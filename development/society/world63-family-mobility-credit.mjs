// Explicitly underwritten, seller-funded instalments for typed non-login
// principals. Never issue a Youdan personal loan to a simulated player.
import {dealerGrants as grants,dealerNotes as notes,dealerMandates as mandates,dealerPeriod} from './world63-family-mobility-credit-schema.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {FamilyOfferDeclined} from './world63-family-mobility-declined.mjs';
export const familyDealerOffice=Symbol('dealer underwriting and approved collection');
export const familyDebitOffice=Symbol('borrower standing instruction owner');
const code=s=>typeof s==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,79}$/.test(s);
const money=n=>Number.isSafeInteger(n)&&n>=0;
const ok=(v,msg='车行分期未通过授权核验')=>{if(!v)throw new FamilyOfferDeclined(msg)};
const read=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const scope=['epochId','epochAt','ordinal','cid','generation','worldVersion','worldMs'];
const matches=(v,q)=>!!v&&scope.every(k=>q[k]===v[k]);
const sameTime=q=>{
 const c=q.processedClock;
 return q.clockRunning===true&&c?.ok===true&&c.readyForActualActivities===true&&c.paused===false&&
  c.source==='formal-committed-processed-clock-v1'&&c.worldVersion===q.worldVersion&&c.epochId===q.epochId&&
  c.epochAt===q.epochAt&&c.maxActualEventWorldMs===q.worldMs&&c.processedWorldMs===q.worldMs&&
  q.processedMs===q.worldMs&&money(q.worldMs);
};
// Equal principal, rounded whole-unit interest on the actual opening balance.
// A contract period is 30 game days. No wall time and no invented earnings.
function schedule(f){
 const {principal,periods,aprBps,maximumInterest,grantRef}=f;
 ok(f.kind==='dealer'&&f.periodDays===30&&f.autoDebit===true&&f.holdTitle===true&&f.consent===true&&code(grantRef)&&
  money(periods)&&periods>=1&&periods<=60&&money(aprBps)&&aprBps<=1200&&money(maximumInterest)&&
  money(principal)&&principal>=periods&&money(principal*aprBps+60000));
 let left=principal;
 const amounts=[];
 for(let i=0;i<periods;i++){
  const repayment=Math.floor(principal/periods)+Number(i<principal%periods);
  const interest=Math.floor((left*aprBps+60000)/120000);
  amounts.push(repayment+interest);left-=repayment;
 }
 const totalDue=amounts.reduce((n,v)=>n+v,0);
 ok(left===0&&money(totalDue)&&totalDue-principal<=maximumInterest);
 return {principal,totalDue,amounts,peak:Math.max(...amounts),kind:'dealer',grantRef,aprBps,periods};
}

function fundingProof(q,proof,authority){
 ok(authority===familyDealerOffice&&matches(proof,q)&&proof.verified===true&&proof.underwritten===true&&
  sameTime(q)&&code(proof.contract)&&code(proof.evidence)&&money(proof.floor)&&money(proof.until)&&proof.until>q.worldMs);
}
function sameTerms(proof,city,terms){
 const s=schedule(terms);
 ok(city===proof.city&&s.grantRef===proof.contract&&s.principal===proof.principal&&s.aprBps===proof.aprBps&&
  s.periods===proof.periods&&s.totalDue===proof.totalDue&&money(proof.floor+s.principal));
 return s;
}
// Independently underwritten terms may be evaluated by the NPC while
// deciding. This preflight creates neither a borrowing mandate nor a loan.
export async function reviewDealerFunding(db,q,proof,{approval,terms,household,offer},authority){
 fundingProof(q,proof,authority);
 const s=sameTerms(proof,offer.order.city,terms);
 ok(proof.approval===approval&&money(q.worldMs+dealerPeriod*s.periods)&&
  s.principal===offer.total-(household.cash-household.protectedReserve));
 ok(await read(db,`SELECT 1 ok FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=?
  AND json_extract(body,'$.districts['||?||'].dealer')>=?`,q.worldVersion,q.worldMs,String(proof.city),proof.floor+s.principal));
 return {...s,floor:proof.floor,reserve:household.protectedReserve};
}
// The same guarded statement works after an existing order or immediately
// after a newly accepted NPC application in a single native batch.
export function prepareDealerGrant(db,q,proof,authority,order){
 fundingProof(q,proof,authority);
 const {approval,contract,evidence,city,floor,until}=proof;
 ok(order.approval===approval&&order.until>=until);
 const s=sameTerms(proof,order.city,order.finance);
 const values=[contract,approval,evidence,city,s.principal,s.periods,s.aprBps,floor,until,q.worldVersion];
 const existing=()=>read(db,`SELECT 1 ok FROM ${grants} WHERE contract=? AND approval=? AND evidence=? AND city=?
  AND principal=? AND periods=? AND apr_bps=? AND floor=? AND until_ms=? AND issued_version=?`,...values);
 const write=db.prepare(`INSERT INTO ${grants} VALUES(CASE WHEN EXISTS(
  SELECT 1 FROM society_world w JOIN world63_family_market_v1 a ON a.approval=?
   WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=?
   AND json_extract(w.body,'$.districts['||?||'].dealer')>=?
   AND a.epoch_id=? AND a.epoch_at=? AND a.ordinal=? AND a.cid=? AND a.generation=?
   AND a.source_kind='generated-npc' AND a.issued_version<=? AND a.issued_ms<=? AND a.until_ms>=?
   AND json_extract(a.terms,'$.city')=? AND json_extract(a.terms,'$.finance')=?
   AND NOT EXISTS(SELECT 1 FROM world63_family_market_cancel_v1 WHERE approval=a.approval)
   AND NOT EXISTS(SELECT 1 FROM world63_family_stock_sales_v1 WHERE approval=a.approval))
   THEN ? END,?,?,?,?,?,?,?,?,?) RETURNING contract`).bind(
   approval,q.worldVersion,q.worldMs,String(city),floor+s.principal,q.epochId,q.epochAt,q.ordinal,q.cid,
   q.generation,q.worldVersion,q.worldMs,until,city,JSON.stringify(order.finance),...values);
 return {write,existing};
}
export async function approveDealerFunding(db,q,proof,authority){
 fundingProof(q,proof,authority);
 const {approval,until}=proof;
 const a=await read(db,`SELECT terms FROM world63_family_market_v1 a WHERE approval=? AND epoch_id=? AND epoch_at=?
  AND ordinal=? AND cid=? AND generation=? AND source_kind='generated-npc' AND issued_version<=?
  AND issued_ms<=? AND until_ms>=? AND NOT EXISTS(SELECT 1 FROM world63_family_market_cancel_v1 WHERE approval=a.approval)`,
  approval,q.epochId,q.epochAt,q.ordinal,q.cid,q.generation,q.worldVersion,q.worldMs,until);
 ok(a);
 const {write,existing}=prepareDealerGrant(db,q,proof,authority,{...JSON.parse(a.terms),approval,until});
 try{
  const row=await write.first();
  ok(row,'车行现有资金不足');return {ok:true,replayed:false};
 }catch(error){
  if(await existing())
   return {ok:true,replayed:true};
  throw error;
 }
}
export async function quoteDealerFunding(db,q,{terms,household,offer,approval}){
 const s=schedule(terms);
 const g=await read(db,`SELECT * FROM ${grants} WHERE approval=? AND contract=? AND issued_version<=? AND until_ms>?`,
  approval,s.grantRef,q.worldVersion,q.worldMs);
 ok(sameTime(q)&&g&&g.city===offer.order.city&&s.principal===g.principal&&s.aprBps===g.apr_bps&&s.periods===g.periods&&
  money(q.worldMs+dealerPeriod*s.periods)&&s.principal===offer.total-(household.cash-household.protectedReserve));
 return {...s,floor:g.floor,reserve:household.protectedReserve};
}
export function openDealerNote(db,s,request,car){
 const {context:q,payment:p}=s;
 return db.prepare(`INSERT INTO ${notes}(contract,actor,request_id,epoch_id,epoch_at,city,vehicle_id,opened_ms,reserve,schedule,total,next_ms)
  VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).bind(p.grantRef,q.uid,request,q.epochId,q.epochAt,q.city,car.vehicleInstanceId,q.worldMs,
   p.reserve,JSON.stringify(p.amounts),p.totalDue,q.worldMs+dealerPeriod);
}

export async function changeDealerDebit(db,q,proof,authority){
 ok(authority===familyDebitOffice&&matches(proof,q)&&proof.verified===true&&proof.consent===true&&
  code(proof.contract)&&code(proof.evidence)&&typeof proof.enabled==='boolean'&&money(proof.prior));
 const v=await readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority);
 ok(v.ok&&matches(v,q)&&v.nativeMarketAccount);
 if(proof.memberRevision!==undefined)ok(v.memberRevision===proof.memberRevision&&v.memberHash===proof.stateHash);
 const {contract,prior,evidence,enabled}=proof;
 const row=await read(db,`INSERT INTO ${mandates} SELECT c.contract,?,?,? FROM ${notes} c
  JOIN society_world w ON w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=?
  WHERE c.contract=? AND c.actor=? AND c.closed_ms IS NULL AND
   EXISTS(SELECT 1 FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=?
    AND generation=? AND revision=? AND state_hash=?) AND
   COALESCE((SELECT max(revision) FROM ${mandates} WHERE contract=c.contract),0)=? RETURNING revision`,
  prior+1,Number(enabled),evidence,q.worldVersion,q.worldMs,contract,v.principalKey,
  v.epochId,v.epochAt,v.ordinal,v.cid,v.generation,v.memberRevision,v.memberHash,prior);
 if(row)return {...row,replayed:false};
 const priorRow=await read(db,`SELECT revision FROM ${mandates} d JOIN ${notes} c USING(contract)
  WHERE d.contract=? AND c.actor=? AND d.revision=? AND d.evidence=? AND d.enabled=?`,
  contract,v.principalKey,prior+1,evidence,Number(enabled));
 ok(priorRow);return {...priorRow,replayed:true};
}
const current=`SELECT c.*,g.principal,g.periods,p.ordinal,p.cid,p.generation,
 COALESCE((SELECT enabled FROM ${mandates} WHERE contract=c.contract ORDER BY revision DESC LIMIT 1),1) enabled
 FROM ${notes} c JOIN ${grants} g USING(contract) JOIN society_npc_economic_principals p ON p.principal_key=c.actor`;
export async function readNpcDebt(db,q,contract,authority){
 ok(authority===familyDealerOffice&&code(contract));
 const r=await read(db,current+' WHERE c.contract=? AND c.epoch_id=? AND c.epoch_at=? AND p.ordinal=? AND p.cid=? AND p.generation=?',
  contract,q.epochId,q.epochAt,q.ordinal,q.cid,q.generation);
 if(!r)return null;
 const amount=JSON.parse(r.schedule)[r.periods_paid]??0;
 return {contract,periods:r.periods,paidPeriods:r.periods_paid,principal:r.principal,paid:r.paid,outstanding:r.total-r.paid,
  nextAmount:amount,nextMs:r.next_ms,closedMs:r.closed_ms,autoDebit:!!r.enabled,
  due:r.next_ms!==null&&q.worldMs>=r.next_ms,overdue:r.next_ms!==null&&q.worldMs>r.next_ms};
}
export async function payNpcPeriod(db,q,{contract,period},authority){
 ok(authority===familyDealerOffice&&code(contract)&&money(period)&&period>0&&period<=60&&sameTime(q));
 const key='vehicle-pay-'+contract+'-'+period;
 const committed=async()=>{
  const r=await read(db,`SELECT r.version,r.delta FROM ${notes} c JOIN society_receipts r ON r.actor=c.actor
   JOIN society_npc_economic_principals p ON p.principal_key=c.actor
   WHERE c.contract=? AND c.epoch_id=? AND c.epoch_at=? AND p.ordinal=? AND p.cid=? AND p.generation=?
    AND r.request_id=? AND r.command='npc-vehicle-pay' AND c.periods_paid>=?`,
   contract,q.epochId,q.epochAt,q.ordinal,q.cid,q.generation,key,period);
  return r&&{ok:true,replayed:true,...r};
 };
 const prior=await committed();if(prior)return prior;
 try{
  const debt=await readNpcDebt(db,q,contract,authority);
  ok(debt?.due&&debt.autoDebit&&debt.paidPeriods+1===period&&debt.nextAmount>0,'尚未到期、代扣已暂停或期次变化');
  const v=await readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority);
  ok(v.ok&&matches(v,q)&&v.nativeMarketAccount&&v.actor?.caravan?.vehicleInstanceId);
  const row=await read(db,`INSERT INTO society_receipts VALUES((SELECT p.principal_key
    FROM society_npc_economic_principals p JOIN society_pop_members m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at
     AND m.ordinal=p.ordinal AND m.cid=p.cid AND m.generation=p.generation
    WHERE p.principal_key=? AND p.actor_revision=? AND m.revision=? AND m.state_hash=?),
    ?,'npc-vehicle-pay',?,?,?) RETURNING version,delta`,
   v.principalKey,v.actorRevision,v.memberRevision,v.memberHash,key,-debt.nextAmount,q.worldVersion+1,q.worldMs);
  ok(row);return {ok:true,replayed:false,...row};
 }catch(error){
  const replay=await committed();if(replay)return replay;throw error;
 }
}

// One due entry per active contract. Keyset seek advances even past an
// unfunded account. The next sweep revisits it, never a synthetic payment.
export async function dueNpcInstalments(db,q,{cursor=null,limit=32}={},authority){
 ok(authority===familyDealerOffice&&sameTime(q)&&money(limit)&&limit>=1&&limit<=128);
 if(cursor)ok(money(cursor.nextMs)&&code(cursor.contract));
 const {results}=await db.prepare(`SELECT c.contract,c.next_ms nextMs,c.periods_paid+1 period,p.ordinal,p.cid,p.generation
  FROM ${notes} c INDEXED BY world63_family_dealer_due_v1 JOIN society_npc_economic_principals p ON p.principal_key=c.actor
  WHERE c.epoch_id=? AND c.epoch_at=? AND c.closed_ms IS NULL AND c.next_ms<=? AND (c.next_ms,c.contract)>(?,?)
  ORDER BY c.next_ms,c.contract LIMIT ?`).bind(q.epochId,q.epochAt,q.worldMs,cursor?.nextMs??0,cursor?.contract??'',limit+1).all();
 const items=results.slice(0,limit),last=items.at(-1);
 return {items,next:results.length>limit?{nextMs:last.nextMs,contract:last.contract}:null};
}
