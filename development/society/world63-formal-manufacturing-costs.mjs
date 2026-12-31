// Reconciles bounded original society manufacturing receipt deltas, not an
// operating P&L, value-added/GDP, full payroll ledger or new transaction.
// Owner-only internal consumer; caller is the already-authorized owner feed.
export const manufacturingCostAuthority=Symbol('formal statistics owner');
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const day=86400000;
const fields=['entries','output','rawPurchase','npcWagePosted','playerWageEscrow','factoryFee','factoryCashOut','shipped','salesRevenue','buyerFee','buyerCost','buyerOutput'];
const assertHead=h=>['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(h?.epochId)&&[h.epochAt,h.worldVersion,h.worldMs].every(nat)&&h.worldVersion>0&&h.worldMs>=h.epochAt;
export function manufacturingCostQuery(h,limit=2048){
 if(!assertHead(h)||!nat(limit)||limit<1||limit>2048)return null;
 const start=h.epochAt+Math.floor((h.worldMs-h.epochAt)/(30*day))*30*day;
 const prior=start===h.epochAt?start:start-30*day;
 const sql=`WITH s(epochId,epochAt,worldVersion,worldMs,currentStart,priorStart) AS (VALUES(?,?,?,?,?,?)),
 firms AS MATERIALIZED (SELECT entity_id,revision,body FROM society_entities WHERE kind='firms' LIMIT ${limit+1}),
 cap AS (SELECT count(*) scanned,count(*)<=${limit} AND EXISTS(SELECT 1 FROM society_world w
 JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND
 ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1) e ON e.request_id=s.epochId AND e.world_ms=s.epochAt
 WHERE w.singleton=1 AND w.version=s.worldVersion AND json_extract(w.body,'$.now')=s.worldMs AND json_extract(w.body,'$.format')=2) ready FROM firms CROSS JOIN s),
 raw AS MATERIALIZED (SELECT f.entity_id id,json_extract(f.body,'$.city') city,j.value r
 FROM firms f CROSS JOIN s CROSS JOIN cap JOIN json_each(f.body,'$.manufacturingEvidence') j
 WHERE cap.ready AND f.revision BETWEEN 1 AND s.worldVersion AND json_extract(f.body,'$.sector')=7
 AND json_type(f.body,'$.city')='integer' AND json_extract(f.body,'$.city') BETWEEN 0 AND 62
 AND json_type(f.body,'$.manufacturingEvidence')='array' AND json_array_length(f.body,'$.manufacturingEvidence')<=32 AND j.type='object'),
 observed AS MATERIALIZED (SELECT *,json_extract(r,'$.operationId') op,
 CASE WHEN json_extract(r,'$.worldMs')>=s.currentStart THEN 'current' ELSE 'closed' END window
 FROM raw CROSS JOIN s WHERE json_extract(r,'$.schema')='world63-formal-manufacturing-receipt-v1'
 AND json_type(r,'$.formal')='true' AND json_extract(r,'$.currency')='联邦币'
 AND json_type(r,'$.operationId')='text' AND length(json_extract(r,'$.operationId')) BETWEEN 1 AND 160
 AND json_type(r,'$.firmId')='integer' AND CAST(json_extract(r,'$.firmId') AS TEXT)=id
 AND json_type(r,'$.city')='integer' AND json_extract(r,'$.city')=city
 AND json_type(r,'$.worldMs')='integer' AND json_extract(r,'$.worldMs') BETWEEN s.priorStart AND s.worldMs),
 dedup AS (SELECT *,count(*) OVER(PARTITION BY op) occurrences FROM observed),
 valid AS MATERIALIZED (SELECT *,json_extract(r,'$.kind') kind FROM dedup WHERE occurrences=1
 AND json_type(r,'$.publicFee')='integer' AND json_extract(r,'$.publicFee')=2 AND (
 (json_extract(r,'$.kind')='production' AND json_type(r,'$.rawUsed')='integer' AND json_extract(r,'$.rawUsed')=1
 AND json_type(r,'$.output')='integer' AND json_extract(r,'$.output') IN(2,3)
 AND json_type(r,'$.rawPurchase')='integer' AND json_extract(r,'$.rawPurchase') IN(0,30)
 AND json_type(r,'$.wagePosted')='integer' AND json_extract(r,'$.wagePosted') BETWEEN 0 AND 1000000
 AND json_type(r,'$.wageEscrow')='integer' AND json_extract(r,'$.wageEscrow') BETWEEN 0 AND 1000000
 AND ((json_extract(r,'$.actor.sourceType')='formal-society-npc' AND json_type(r,'$.payrollFinal')='true'
 AND json_extract(r,'$.wagePosted')>0 AND json_extract(r,'$.wageEscrow')=0)
 OR (json_extract(r,'$.actor.sourceType')='formal-society-player' AND json_type(r,'$.payrollFinal')='false'
 AND json_extract(r,'$.wagePosted')=0 AND json_extract(r,'$.wageEscrow')>0))
 AND json_type(r,'$.factoryCashDelta')='integer'
 AND json_extract(r,'$.factoryCashDelta')=-(json_extract(r,'$.rawPurchase')+2+json_extract(r,'$.wagePosted')+json_extract(r,'$.wageEscrow')))
 OR (json_extract(r,'$.kind')='shipment' AND json_extract(r,'$.actor.sourceType')='formal-society-player'
 AND json_type(r,'$.shipped')='integer' AND json_extract(r,'$.shipped')=1
 AND json_type(r,'$.salesRevenue')='integer' AND json_extract(r,'$.salesRevenue')=30
 AND json_type(r,'$.buyerCost')='integer' AND json_extract(r,'$.buyerCost')=32
 AND json_type(r,'$.buyerOutput')='integer' AND json_extract(r,'$.buyerOutput') IN(2,3)))),
 grouped AS (SELECT window,city,kind,count(*) entries,
 sum(CASE WHEN kind='production' THEN json_extract(r,'$.output') ELSE 0 END) output,
 sum(CASE WHEN kind='production' THEN json_extract(r,'$.rawPurchase') ELSE 0 END) rawPurchase,
 sum(CASE WHEN kind='production' THEN json_extract(r,'$.wagePosted') ELSE 0 END) npcWagePosted,
 sum(CASE WHEN kind='production' THEN json_extract(r,'$.wageEscrow') ELSE 0 END) playerWageEscrow,
 sum(CASE WHEN kind='production' THEN 2 ELSE 0 END) factoryFee,
 sum(CASE WHEN kind='production' THEN -json_extract(r,'$.factoryCashDelta') ELSE 0 END) factoryCashOut,
 sum(CASE WHEN kind='shipment' THEN json_extract(r,'$.shipped') ELSE 0 END) shipped,
 sum(CASE WHEN kind='shipment' THEN json_extract(r,'$.salesRevenue') ELSE 0 END) salesRevenue,
 sum(CASE WHEN kind='shipment' THEN 2 ELSE 0 END) buyerFee,
 sum(CASE WHEN kind='shipment' THEN json_extract(r,'$.buyerCost') ELSE 0 END) buyerCost,
 sum(CASE WHEN kind='shipment' THEN json_extract(r,'$.buyerOutput') ELSE 0 END) buyerOutput FROM valid GROUP BY window,city,kind)
 SELECT (SELECT scanned FROM cap) scanned,(SELECT ready FROM cap) ready,
 (SELECT count(*) FROM observed) observed,(SELECT count(*) FROM valid) verified,
 (SELECT json_group_array(json_object('window',window,'city',city,'kind',kind,${fields.map(k=>"'"+k+"',"+k).join(',')})) FROM grouped) groups`;
 return {sql,params:[h.epochId,h.epochAt,h.worldVersion,h.worldMs,start,prior],period:{currentStart:start,closedStart:prior===start?null:prior,observedThrough:h.worldMs}};
}
export function reconcileManufacturingCosts(raw,head,authority){
 if(authority!==manufacturingCostAuthority||!assertHead(head)||raw?.ready!==1||![raw.scanned,raw.observed,raw.verified].every(nat)||raw.scanned>2048||raw.verified>raw.observed)return null;
 const period=manufacturingCostQuery(head).period;
 let groups;try{groups=JSON.parse(raw.groups)}catch{return null}
 if(!Array.isArray(groups)||groups.length>252)return null;
 let total=0;const seen=new Set(),byWindow=new Map();
 for(const g of groups){
  const key=[g.window,g.city,g.kind].join('/');
  if(seen.has(key)||!['current','closed'].includes(g.window)||(g.window==='closed'&&period.closedStart===null)||!nat(g.city)||g.city>=63||!['production','shipment'].includes(g.kind)||!fields.every(k=>nat(g[k]))||!g.entries)return null;
  seen.add(key);
  const p=g.kind==='production';
  if(p?(g.output<2*g.entries||g.output>3*g.entries||g.rawPurchase%30||g.rawPurchase>30*g.entries||
    g.factoryFee!==2*g.entries||g.factoryCashOut!==g.rawPurchase+g.npcWagePosted+g.playerWageEscrow+g.factoryFee||
    g.shipped||g.salesRevenue||g.buyerFee||g.buyerCost||g.buyerOutput):
    (g.output||g.rawPurchase||g.npcWagePosted||g.playerWageEscrow||g.factoryFee||g.factoryCashOut||
    g.shipped!==g.entries||g.salesRevenue!==30*g.entries||g.buyerFee!==2*g.entries||g.buyerCost!==g.salesRevenue+g.buyerFee||
    g.buyerOutput<2*g.entries||g.buyerOutput>3*g.entries))return null;
  total+=g.entries;
  const w=byWindow.get(g.window)??{production:null,shipment:null};
  const a=w[g.kind]??Object.fromEntries(fields.map(k=>[k,0]));
  for(const k of fields){a[k]+=g[k];if(!nat(a[k]))return null}
  w[g.kind]=a;byWindow.set(g.window,w);
 }
 if(total!==raw.verified)return null;
 return {schema:'xl5-formal-manufacturing-costs-v1',formal:true,readOnly:true,unit:'federation-coin',
   worldVersion:head.worldVersion,worldMs:head.worldMs,epochId:head.epochId,epochAt:head.epochAt,
   period,coverage:{firmsScanned:raw.scanned,observed:raw.observed,verified:raw.verified,excluded:raw.observed-raw.verified,boundedRecentReceipts:true},
   current:byWindow.get('current')??null,closed:byWindow.get('closed')??null,
   cities:groups.map(g=>Object.fromEntries(['window','city','kind',...fields].map(k=>[k,g[k]]))),
   district:null,actualPlayerPayroll:null,netProfit:null,valueAdded:null,gdp:null,
   scope:'verified observed manufacturing delta; shipped buyer cost and producer revenue overlap; do not sum as GDP or profit; player escrow is not paid wage'};
}
export async function readManufacturingCosts(db,head,authority){
 if(authority!==manufacturingCostAuthority||!db?.batch)return null;
 const q=manufacturingCostQuery(head);if(!q)return null;
 const pin=db.prepare("SELECT 1 ok FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=? AND json_extract(body,'$.format')=2").bind(head.worldVersion,head.worldMs);
 try{const rows=await db.batch([pin,db.prepare(q.sql).bind(...q.params),pin]);
 if(rows[0]?.results?.[0]?.ok!==1||rows[2]?.results?.[0]?.ok!==1)return null;
 return reconcileManufacturingCosts(rows[1]?.results?.[0],head,authority)}catch{return null}
}
