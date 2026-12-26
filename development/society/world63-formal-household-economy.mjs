// Read-only native-world household economy. The caller must provide the
// authenticated current website session actor. Never creates relatives,
// housing, escrow, balances, employment or receipts. Does not use a trial DB.
export const formalHouseholdPath='/api/world/world63/household-economy';
const paths=new Set([formalHouseholdPath,formalHouseholdPath+'/page',formalHouseholdPath+'/panel.js']);
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const id=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s===s.trim()&&!/\s/.test(s);
const headers={'Cache-Control':'private, no-store',Vary:'Cookie','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const json=(value,status=200)=>Response.json(value,{status,headers});
const unavailable=()=>json({ok:false,error:'家庭经济暂不可核实'},409);
const forbidden=()=>json({ok:false,error:'请登录正式角色'},404);

// One snapshot; query only the session actor's own row and receipts. Old
// account receipts have no authoritative life ID, so history is account-scoped.
export const formalHouseholdSQL=`WITH
 head AS (SELECT version,body FROM society_world WHERE singleton=1 AND version>0 AND json_valid(body)),
 epoch AS (SELECT version,world_ms,request_id FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
  AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
  ORDER BY version DESC LIMIT 1),
 self AS (SELECT e.body FROM society_entities e,head WHERE json_extract(head.body,'$.format')=2
  AND e.kind='people' AND e.entity_id=?1 AND e.revision<=head.version AND json_valid(e.body)),
 own_receipts AS (
  SELECT r.world_ms AS at,r.version,r.delta AS amount,json_extract(r.command,'$.type') AS kind,json_extract(r.command,'$.op') AS op,
   json_extract(r.command,'$.price') AS price
  FROM society_receipts r,head,epoch WHERE r.actor=?1 AND r.version>epoch.version AND r.version<=head.version AND r.world_ms>=epoch.world_ms
   AND CASE WHEN json_valid(r.command) THEN json_extract(r.command,'$.type') IN
    ('pay','dutyPay','homeMarket','lease','shop','produce','eat','eatServing','divideMeal','rest','study','clinic','shareMeal') ELSE 0 END
  ORDER BY r.version DESC,r.request_id DESC LIMIT 64
 )
 SELECT head.version,json_extract(head.body,'$.tick') AS tick,json_extract(head.body,'$.now') AS now,epoch.world_ms AS epochStart,
  self.body AS self, b.deposit,b.frozen,
  (SELECT CASE WHEN json_type(h.family_json)='array' THEN json_array_length(h.family_json) ELSE NULL END FROM player_homes h WHERE h.user_id=?1) AS profileContacts,
  EXISTS(SELECT 1 FROM xile_marriage_member_v1 m JOIN xile_marriage_certificate_v1 c ON c.id=m.certificate_id
   JOIN xile_marriage_app_v1 a ON a.id=c.id WHERE m.user_id=?1 AND a.state='issued' AND (a.proposer=?1 OR a.recipient=?1)) AS marriageRegistered,
  (SELECT json_group_array(json_object('at',at,'version',version,'amount',amount,'kind',kind,'op',op,'price',price)) FROM own_receipts) AS receipts
 FROM head CROSS JOIN epoch CROSS JOIN self LEFT JOIN bank_accounts b ON b.user_id=?1
 WHERE head.version>=epoch.version`;

function personalResidence(p,tick){
 const out={kind:'unverified',unit:null,until:null};
 if(p.homeTitle!=null){
  const h=p.homeTitle;
  if(safe(h.unit)&&safe(h.serial)&&h.serial>0&&h.serial===p.homeRevision)
   return {kind:'owned',unit:h.unit,until:null};
  return out;
 }
 if(p.lease!=null&&safe(p.lease.unit)&&safe(p.lease.until)&&p.lease.until>tick)
  return {kind:'rented',unit:p.lease.unit,until:p.lease.until};
 if(p.birthHome&&id(p.birthHome.door)&&safe(p.birthHome.floor)&&p.birthHome.floor>=1)
  return {kind:'registeredBirthResidence',unit:null,until:null};
 return p.lease&&safe(p.lease.until)&&p.lease.until<=tick?{...out,kind:'expiredLease'}:out;
}
function receiptCategory(r){
 const {kind,op,amount,price}=r;
 if(!Number.isSafeInteger(amount))return null;
 if(['pay','dutyPay'].includes(kind)&&amount>0)return 'paidWorkReceipt';
 if(kind==='lease'&&amount<0)return 'housingRent';
 if(kind==='homeMarket'&&safe(price)&&price===Math.abs(amount)){
  if(op==='rent'&&amount<0)return 'housingRent';
  if(op==='buy'&&amount<0)return 'housingPurchase';
  if(op==='sell'&&amount>0)return 'housingSale';
 }
 // Native shop purchases are not necessarily food; do not guess sector.
 if(kind==='shop'&&amount<0&&price===-amount)return 'storePurchase';
 if(kind==='produce'&&op==='buy'&&amount<0&&price===-amount)return 'producePurchase';
 if(kind==='study'&&amount<0)return 'trainingPayment';
 if(kind==='clinic'&&amount<0)return 'clinicPayment';
 if(['eat','eatServing','divideMeal','rest','shareMeal'].includes(kind)&&amount===0)return kind;
 return null;
}
export function formalHouseholdProjection(row){
 if(!row||!safe(row.version)||row.version<1||!safe(row.tick)||!safe(row.now)||!safe(row.epochStart)||row.now<row.epochStart)return null;
 let p,raw;try{p=JSON.parse(row.self);raw=JSON.parse(row.receipts??'[]')}catch{return null}
 if(!id(p?.cid)||!safe(p.generation)||p.generation<1||p.deceased===true||p.deceased===1||p.lifeStatus==='deceased'||p.incident?.stage==='dead')return null;
 if(!Array.isArray(raw)||raw.length>64)return null;
 const receipts=[];
 for(const r of raw){
  const category=receiptCategory(r);
  if(!category||!safe(r.version)||r.version>row.version||!safe(r.at)||r.at<row.epochStart||r.at>row.now)continue;
  receipts.push({category,amount:r.amount,worldMs:r.at,revision:r.version});
 }
 const wholeSum=key=>{const n=receipts.filter(r=>key.includes(r.category)).reduce((sum,r)=>sum+Math.abs(r.amount),0);return safe(n)?n:null};
 return {ok:true,formal:true,readOnly:true,source:'native-world63-authenticated-self',version:row.version,tick:row.tick,
  membership:{ownFormalLife:true,verifiedMembersLowerBound:1,coResidentCount:null,sharedAssets:null,
   status:'registry-not-proven',namedProfileContacts:safe(row.profileContacts)?row.profileContacts:null,
   marriageRegistered:row.marriageRegistered===1},
  residence:personalResidence(p,row.tick),
  own:{deposit:safe(row.deposit)?row.deposit:null,accountStatus:safe(row.deposit)?row.frozen===0?'open':row.frozen===1?'frozen':'unknown':'missing',
   energy:safe(p.energy)&&p.energy<=100?p.energy:null,nutritionMeals:safe(p.bag?.[6])?p.bag[6]:null,servings:safe(p.servings)?p.servings:null},
  receipts:{scope:'account-recent-not-entire-household-or-generation',maximum:64,items:receipts,
   recentVerifiedPay:wholeSum(['paidWorkReceipt']),recentHousingPayments:wholeSum(['housingRent','housingPurchase']),
   recentProducePayments:wholeSum(['producePurchase']),recentStorePayments:wholeSum(['storePurchase'])},
  permissions:{sharedWallet:false,sharedHousing:false,automaticRenewal:false,automaticPay:false,transactionEntrypoint:'/open-world'}};
}
export async function readFormalHouseholdEconomy(db,actor){
 if(!db?.prepare||!id(actor))return null;
 try{return formalHouseholdProjection(await db.prepare(formalHouseholdSQL).bind(actor).first())}catch{return null}
}
function render(root,data){
 const d=root.ownerDocument;const add=(tag,text)=>{const e=d.createElement(tag);e.textContent=String(text);root.append(e);return e};
 const num=n=>Number.isSafeInteger(n)?n.toLocaleString('zh-CN'):'未核实';
 add('h2','正式家庭经济 · 本人记录');add('p','该页只读取原正式角色、住房和本人实际收支，不产生新工资、不扣款。');
 add('p','已核实本人；共同居住成员人数尚未登记核实。资料家人 '+num(data.membership.namedProfileContacts)+'（虚构档案称呼，不是同住成员）。');
 add('p','住房状态：'+({owned:'本人产权',rented:'本人有效租约',registeredBirthResidence:'登记出生居所（非产权）',expiredLease:'租约已经到期',unverified:'暂无核实住房'}[data.residence.kind]??'未核实'));
 add('p','本人银行存款：'+num(data.own.deposit)+' 联邦币；体力 '+num(data.own.energy)+'；营养餐 '+num(data.own.nutritionMeals)+'；餐点 '+num(data.own.servings));
 add('p','最近本人实收工作凭证 '+num(data.receipts.recentVerifiedPay)+'；住房支付 '+num(data.receipts.recentHousingPayments)+'；农贸购买 '+num(data.receipts.recentProducePayments)+'；商店购买 '+num(data.receipts.recentStorePayments)+' 联邦币。');
 add('p','凭证为账号最近最多64条（并非完整家庭账本，也不保证属于当前角色代际）；零条不等于历史没有发生。');
 const labels={paidWorkReceipt:'已收薪',housingRent:'租金',housingPurchase:'住房购买',housingSale:'住房出售',storePurchase:'商店购买',producePurchase:'农贸购买',trainingPayment:'进修',clinicPayment:'医疗',eat:'用餐',eatServing:'分餐食用',divideMeal:'分餐',rest:'休息',shareMeal:'分享餐食'};
 for(const x of data.receipts.items.slice(0,12))add('p',(labels[x.category]??x.category)+' · '+(x.amount>0?'+':'')+x.amount+' 联邦币 · 世界时刻 '+x.worldMs);
}
async function mount(root,path){
 if(!root)return;
 const status=root.ownerDocument.createElement('p');status.setAttribute('role','status');status.textContent='正在核对正式角色与凭证…';root.replaceChildren(status);
 try{
  const r=await fetch(path,{credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'X-Xile-Map-Mode':'national-63'}});
  if(!r.ok)throw Error('unavailable');
  const q=await r.json();if(q.ok!==true||q.formal!==true||q.readOnly!==true||q.membership?.ownFormalLife!==true||q.permissions?.sharedWallet!==false)throw Error('unverified');
  root.replaceChildren();render(root,q);
 }catch{status.textContent='未核实正式角色或会话，请返回开放世界登录后重试。';root.replaceChildren(status);}
}
const panel='('+mount.toString()+')(document.querySelector("#household-economy"),'+JSON.stringify(formalHouseholdPath)+');\n'+render.toString();
const page='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>正式家庭经济</title><style>body{font:16px system-ui;max-width:720px;margin:auto;padding:1rem;color:#193d30;background:#f7f5e9}main{padding:12px;background:white;border-radius:12px}p{overflow-wrap:anywhere}a{display:inline-block;padding:12px}</style><h1>家庭经济</h1><main id="household-economy"></main><p><a href="/open-world">进入正式世界：住房交易、农贸市场、工作和日常用餐</a></p><script src="'+formalHouseholdPath+'/panel.js"></script></html>';
export async function fetchFormalHouseholdEconomy(request,env,authorize){
 const u=new URL(request.url),site=request.headers.get('sec-fetch-site'),origin=request.headers.get('origin');
 if(u.protocol!=='https:'||u.search||u.hash||!paths.has(u.pathname)||env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||typeof authorize!=='function')return forbidden();
 if(request.method!=='GET')return json({ok:false,error:'只读入口'},405);
 if(origin&&origin!==u.origin||site&&site!=='same-origin'&&!(site==='none'&&u.pathname!==formalHouseholdPath))return forbidden();
 let actor;try{actor=await authorize(request,env)}catch{return forbidden()}if(!id(actor))return forbidden();
 if(u.pathname!==formalHouseholdPath){const isPage=u.pathname.endsWith('/page');
  return new Response(isPage?page:panel,{headers:{...headers,'Content-Type':isPage?'text/html; charset=utf-8':'application/javascript; charset=utf-8',
   'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}})}
 if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return forbidden();
 const data=await readFormalHouseholdEconomy(env.XILE_DB,actor);
 try{if(await authorize(request,env)!==actor)return forbidden()}catch{return forbidden()}
 return data?json(data):unavailable();
}
