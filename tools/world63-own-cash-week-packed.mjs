// #1010 independent account receipt-week view. The existing formal household
// authenticated-read handler remains the only authority; no separate API,
// schema, cash/contract, household allocation, identity or write path.
export const ownCashWeekMs=604800000;
export const ownCashWeekCap=128;
// Native account receipt delta is an actually posted game-currency movement,
// not household income, not present-role earnings and not all bank bookings.
// Use the same historical epoch and same world-head snapshot as the old read.
// Limit result rows before JSON aggregation and never export raw receipt IDs,
// payloads, actor, member, account, CID or unrelated figures.
export const ownCashWeekCTE=`own_cash_week AS (
  SELECT r.world_ms AS at,r.version,r.delta AS amount,
   CASE WHEN json_valid(r.command) THEN json_extract(r.command,'$.type') END AS kind,
   CASE WHEN json_valid(r.command) THEN json_extract(r.command,'$.op') END AS op
  FROM society_receipts r,head,epoch
  WHERE r.actor=?1 AND r.version>epoch.version AND r.version<=head.version
   AND typeof(r.world_ms)='integer' AND r.world_ms>=epoch.world_ms
   AND r.world_ms>json_extract(head.body,'$.now')-604800000
   AND r.world_ms<=json_extract(head.body,'$.now') AND r.delta IS NOT 0
  ORDER BY r.version DESC,r.request_id DESC LIMIT 129
 ), own_cash_week_invalid AS (
  SELECT EXISTS(SELECT 1 FROM society_receipts r,head,epoch
   WHERE r.actor=?1 AND r.version>epoch.version AND r.version<=head.version
    AND r.delta IS NOT 0
    AND (typeof(r.world_ms)!='integer' OR r.world_ms<epoch.world_ms OR r.world_ms>json_extract(head.body,'$.now')
      OR (r.world_ms>=epoch.world_ms AND r.world_ms>json_extract(head.body,'$.now')-604800000 AND typeof(r.delta)!='integer'))
  ) AS bad
 )`;
export const ownCashWeekColumns=`(SELECT json_group_array(json_object('at',at,'version',version,'amount',amount,'kind',kind,'op',op)) FROM own_cash_week) AS cashWeekRows,
  (SELECT bad FROM own_cash_week_invalid) AS cashWeekInvalid`;
export function projectOwnCashWeek(row){
 const WEEK=604800000,CAP=128;
 const safe=n=>Number.isSafeInteger(n)&&n>=0;
 const unknown=()=>({scope:'own-account-current-epoch-native-receipts',coverage:'unverified',periodGamesDays:7,count:null,amounts:null});
 if(!row||!safe(row.now)||!safe(row.epochStart)||row.epochStart>row.now||!safe(row.version)||row.version<1||row.cashWeekInvalid!==0)return unknown();
 let rows;try{rows=JSON.parse(row.cashWeekRows)}catch{return unknown()}
 if(!Array.isArray(rows)||rows.length>CAP+1)return unknown();
 // An epoch beginning inside the rolling seven-day window and a result
 // cap have distinct meaning. Never label either as full-window history.
 const cap=rows.length>CAP,epoch=row.epochStart>row.now-WEEK;
 const summary={inflow:0,outflow:0,net:0,verifiedWorkInflow:0,loanRepaymentOutflow:0,trainingOutflow:0,transferInflow:0,transferOutflow:0,otherInflow:0,otherOutflow:0};
 let last=row.version;
 for(const item of rows){
  if(!item||!safe(item.at)||item.at<row.epochStart||item.at<=row.now-WEEK||item.at>row.now||!safe(item.version)||item.version<1||item.version>last||!Number.isSafeInteger(item.amount)||item.amount===0)return unknown();
  last=item.version;
 }
 for(const {amount,kind,op}of rows.slice(0,CAP)){
  if(amount>0){summary.inflow+=amount;
   if(kind==='pay'||kind==='dutyPay')summary.verifiedWorkInflow+=amount;
   else if(kind==='finance'&&['withdraw','redeem'].includes(op))summary.transferInflow+=amount;
   else summary.otherInflow+=amount;
  }else{const n=-amount;summary.outflow+=n;
   if(kind==='finance'&&op==='repay')summary.loanRepaymentOutflow+=n;
   else if((kind==='career'&&op==='enroll')||kind==='study')summary.trainingOutflow+=n;
   else if(kind==='finance'&&['save','saveFamily','invest'].includes(op))summary.transferOutflow+=n;
   else summary.otherOutflow+=n;
  }
 }
 summary.net=summary.inflow-summary.outflow;
 if(!Object.values(summary).every(Number.isSafeInteger))return unknown();
 return {scope:'own-account-current-epoch-native-receipts',coverage:cap?(epoch?'epoch-and-cap-partial':'cap-partial'):(epoch?'epoch-partial':'complete-native-window'),periodGamesDays:7,count:Math.min(rows.length,CAP),amounts:summary};
}
const ensure=(value,message)=>{if(!value)throw Error(message)};
const sourceAnchors=[
 ['week-cte',`  ORDER BY r.version DESC,r.request_id DESC LIMIT 64
 )
 SELECT head.version,`,`  ORDER BY r.version DESC,r.request_id DESC LIMIT 64
 ), ${ownCashWeekCTE}
 SELECT head.version,`],
 ['week-columns',`FROM own_receipts) AS receipts
 FROM head CROSS JOIN epoch CROSS JOIN self`,`FROM own_receipts) AS receipts,
  ${ownCashWeekColumns}
 FROM head CROSS JOIN epoch CROSS JOIN self`],
 ['week-projector','export function formalHouseholdProjection(row){',projectOwnCashWeek.toString()+'\nexport function formalHouseholdProjection(row){'],
 ['week-projection',`recentStorePayments:wholeSum(['storePurchase'])},
  permissions:{sharedWallet:false`,`recentStorePayments:wholeSum(['storePurchase'])},
  cashWeek:projectOwnCashWeek(row),
  permissions:{sharedWallet:false`],
 ['week-visible',` add('p','凭证为账号最近最多64条（并非完整家庭账本，也不保证属于当前角色代际）；零条不等于历史没有发生。');
 const labels=`,` add('p','凭证为账号最近最多64条（并非完整家庭账本，也不保证属于当前角色代际）；零条不等于历史没有发生。');
 const week=data.cashWeek;
 if(week?.scope==='own-account-current-epoch-native-receipts'){
  add('h3','近七个游戏日 · 本账号收支凭证');
  const a=week.amounts,valid=a&&week.coverage!=='unverified'&&Number.isSafeInteger(week.count);
  if(valid){
   const complete=week.coverage==='complete-native-window';
   add('p',(complete?'完整的本期非零收据':'截至当前历元/读取上限的部分凭证')+' · '+num(week.count)+' 条。');
   add('p','入账 '+num(a.inflow)+'；出账 '+num(a.outflow)+'；净变动 '+num(a.net)+' 联邦币。');
   add('p','实收工作 '+num(a.verifiedWorkInflow)+'；还款 '+num(a.loanRepaymentOutflow)+'；进修 '+num(a.trainingOutflow)+'；转入/转出 '+num(a.transferInflow)+' / '+num(a.transferOutflow)+'；其他入账/出账 '+num(a.otherInflow)+' / '+num(a.otherOutflow)+' 联邦币。');
  }else add('p','本期收支无法完整核实，请以原正式交易凭证为准。');
  add('p','只统计当前历元、本账号已入账的社会系统收据变动；不是完整家庭账本、角色代际收入、全部银行交易或余额推算。部分/未知不代表零。');
 }
 const labels=`]
];
export function patchOwnCashWeek(source){
 ensure(typeof source==='string'&&source.length>1000,'missing household module');
 let text=source;const changes=[];
 for(const [id,before,after]of sourceAnchors){
  ensure(text.split(before).length===2&&!text.includes(after),'anchor drift '+id);
  text=text.replace(before,()=>after);changes.push({id,before,after});
 }
 ensure(undoOwnCashWeek(text,changes)===source,'cash week exact inverse failed');
 return {source:text,changes};
}
export function undoOwnCashWeek(source,changes){
 let text=source;for(const {id,before,after}of [...changes].reverse()){
  ensure(text.split(after).length===2,'inverse anchor drift '+id);text=text.replace(after,()=>before);
 }return text;
}
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
export async function composeOwnCashWeek(parts,expected){
 const name='formal-household-economy.mjs';
 ensure(parts instanceof Map&&parts.size===expected.moduleCount,'module count drift');
 ensure(await digest(parts.get('worker.js'))===expected.mainSha,'main drift');
 const old=parts.get(name);ensure(await digest(old)===expected.householdSha,'household drift');
 const patch=patchOwnCashWeek(old),next=new Map(parts);next.set(name,patch.source);
 ensure([...next].filter(([n,text])=>text!==parts.get(n)).length===1,'other module changed');
 const inverse=new Map(next);inverse.set(name,undoOwnCashWeek(patch.source,patch.changes));
 ensure([...parts].every(([n,text])=>inverse.get(n)===text),'full module inverse failed');
 return {next,changes:patch.changes,proof:{name,mainSha:expected.mainSha,before:expected.householdSha,after:await digest(patch.source),unchangedModules:parts.size-1,inverse:true,productionReads:0,productionWrites:0}};
}
