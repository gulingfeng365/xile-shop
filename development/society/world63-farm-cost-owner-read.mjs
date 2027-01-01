// Original farm plant/reap/deliver receipts; owner-only internal query.
// A harvest has a batch id; a sale does not. Never assign sale proceeds to
// harvested lots or infer inventory valuation, COGS, net profit or GDP.
export const farmCostAuthority=Symbol('formal statistics owner');
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const windowMs=30*86400000,capLimit=16384;
const scope=h=>['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(h?.epochId)&&[h.epochAt,h.worldVersion,h.worldMs].every(nat)&&h.worldVersion>0&&h.worldMs>=h.epochAt;
const crops=Object.freeze([
 ['小白菜',12,3,4,2],['油菜',16,3,4,2],['番茄',21,4,5,2],['青椒',24,4,5,2],
 ['青梨',55,5,9,3],['苹果',60,5,9,3],['蜜橘',50,5,9,3],['桃子',45,5,8,3],
 ['土豆',25,4,7,3],['芋头',32,4,7,3],['南瓜',40,5,9,3],['玉米',30,4,7,3],
 ['黄豆',38,4,8,4],['红豆',42,4,9,4],['小米',48,5,10,4],['糯米',55,5,11,4]
].map(([name,minutes,yieldUnits,cost,bid])=>Object.freeze({name,minutes,yieldUnits,cost,bid})));
const byCrop=new Map(crops.map(v=>[v.name,v]));
const keys=['seedSales','seedCashIn','buybackReceipts','buybackUnits','buybackCashOut','harvestedBatches','harvestYieldUnits','purchasedSeedBatches','retainedSeedBatches','matchedSeedCashPaid'];
const quote=s=>"'"+s.replaceAll("'","''")+"'";
export function farmCostQuery(h,limit=capLimit){
 if(!scope(h)||!nat(limit)||limit<1||limit>capLimit)return null;
 const start=h.epochAt+Math.floor((h.worldMs-h.epochAt)/windowMs)*windowMs,prior=start===h.epochAt?start:start-windowMs;
 const sql=`WITH s(epochId,epochAt,worldVersion,worldMs,currentStart,priorStart) AS (VALUES(?,?,?,?,?,?)),
 raw AS MATERIALIZED (SELECT actor,request_id,version,world_ms,delta,command FROM society_receipts LIMIT ${limit+1}),
 cap AS (SELECT count(*) scanned,count(*)<=${limit} AND EXISTS(SELECT 1 FROM society_world w
 JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND
 ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1) e ON e.request_id=s.epochId AND e.world_ms=s.epochAt
 WHERE w.singleton=1 AND w.version=s.worldVersion AND json_extract(w.body,'$.now')=s.worldMs AND json_extract(w.body,'$.format')=2) ready FROM raw CROSS JOIN s),
 catalog AS (SELECT json_extract(value,'$.name') product,json_extract(value,'$.minutes') minutes,json_extract(value,'$.yieldUnits') yieldUnits,
 json_extract(value,'$.cost') cost,json_extract(value,'$.bid') bid FROM json_each(${quote(JSON.stringify(crops))})),
 history AS MATERIALIZED (SELECT r.actor,r.request_id,r.version,r.world_ms,r.delta,
 CASE WHEN json_valid(r.command) THEN r.command ELSE '{}' END obj
 FROM raw r CROSS JOIN cap CROSS JOIN s WHERE cap.ready AND r.actor<>'' AND r.world_ms BETWEEN s.epochAt AND s.worldMs
 AND r.version<=s.worldVersion AND r.version>CASE WHEN s.epochId='national-initial-world.formal.v2' THEN 2 ELSE 1 END
 AND CASE WHEN json_valid(r.command) THEN json_extract(r.command,'$.type')='produce' ELSE 0 END),
 ops AS MATERIALIZED (SELECT f.*,json_extract(obj,'$.op') op,json_extract(obj,'$.scope') roleScope,
 json_extract(obj,'$.city') city,json_extract(obj,'$.item') product,json_extract(obj,'$.slot') slot,
 json_extract(obj,'$.revision') revision,coalesce(json_extract(obj,'$.site'),'indoor') site,
 json_extract(obj,'$.batch') batch,json_extract(obj,'$.source') seedSource,json_extract(obj,'$.price') price,
 json_extract(obj,'$.quantity') qty,json_extract(obj,'$.expected') expected,
 count(*) OVER(PARTITION BY actor,json_extract(obj,'$.scope'),json_extract(obj,'$.revision')) revisionUses,
 count(*) OVER(PARTITION BY actor,request_id) requestUses,count(*) OVER(PARTITION BY actor,version) versionUses
 FROM history f WHERE json_extract(obj,'$.op') IN ('plant','reap','deliver')),
 eligible AS MATERIALIZED (SELECT o.*,c.minutes,c.yieldUnits,c.cost,c.bid FROM ops o JOIN catalog c USING(product)
 WHERE revisionUses=1 AND requestUses=1 AND versionUses=1 AND json_type(obj,'$.scope')='text' AND length(roleScope)=64 AND roleScope NOT GLOB '*[^0-9a-f]*'
 AND json_type(obj,'$.request')='text' AND json_extract(obj,'$.request')=request_id
 AND length(request_id) BETWEEN 1 AND 160 AND json_type(obj,'$.city')='integer' AND city BETWEEN 0 AND 62
 AND json_type(obj,'$.revision')='integer' AND revision BETWEEN 0 AND 9007199254740990
 AND (json_type(obj,'$.site') IS NULL OR json_type(obj,'$.site')='text')
 AND (site='indoor' OR (site='plot-ginkgo-1440' AND city=0)) AND typeof(delta)='integer'),
 plants AS MATERIALIZED (SELECT * FROM eligible WHERE op='plant' AND json_type(obj,'$.slot')='integer' AND slot BETWEEN 0 AND 3
 AND json_type(obj,'$.price')='integer' AND ((seedSource='farm' AND site='indoor' AND price=cost AND delta=-cost)
 OR (seedSource='basket' AND price=0 AND delta=0 AND json_type(obj,'$.expected')='integer' AND expected BETWEEN 1 AND 9007199254740991))),
 reaps AS MATERIALIZED (SELECT *,count(*) OVER(PARTITION BY actor,roleScope,batch) batchUses FROM eligible
 WHERE op='reap' AND json_type(obj,'$.slot')='integer' AND slot BETWEEN 0 AND 3 AND delta=0 AND json_type(obj,'$.batch')='integer' AND batch BETWEEN 1 AND revision),
 harvested AS MATERIALIZED (SELECT r.city,r.product,r.world_ms,r.yieldUnits,p.seedSource,-p.delta seedCash
 FROM reaps r JOIN plants p ON p.actor=r.actor AND p.roleScope=r.roleScope AND p.city=r.city
 AND p.product=r.product AND p.slot=r.slot AND p.site=r.site AND p.revision+1=r.batch
 AND p.version<r.version AND r.world_ms>=p.world_ms+p.minutes*60000
 WHERE r.batchUses=1 AND NOT EXISTS (SELECT 1 FROM ops q WHERE q.actor=p.actor AND q.roleScope=p.roleScope
 AND q.op='plant' AND q.slot=p.slot AND q.version>p.version AND q.version<r.version)),
 buyback AS MATERIALIZED (SELECT * FROM eligible WHERE op='deliver' AND site='indoor'
 AND json_type(obj,'$.quantity')='integer' AND qty BETWEEN 1 AND 20
 AND json_type(obj,'$.expected')='integer' AND expected BETWEEN qty AND 9007199254740991
 AND json_type(obj,'$.price')='integer' AND price=bid AND delta=qty*bid),
 selected AS (SELECT city,product,world_ms,1 seedSales,-delta seedCashIn,0 buybackReceipts,0 buybackUnits,0 buybackCashOut,
 0 harvestedBatches,0 harvestYieldUnits,0 purchasedSeedBatches,0 retainedSeedBatches,0 matchedSeedCashPaid FROM plants WHERE seedSource='farm'
 UNION ALL SELECT city,product,world_ms,0,0,1,qty,delta,0,0,0,0,0 FROM buyback
 UNION ALL SELECT city,product,world_ms,0,0,0,0,0,1,yieldUnits,seedSource='farm',seedSource='basket',seedCash FROM harvested),
 grouped AS (SELECT CASE WHEN v.world_ms>=s.currentStart THEN 'current' ELSE 'closed' END window,city,product,
 ${keys.map(k=>'sum('+k+') '+k).join(',')}
 FROM selected v CROSS JOIN s WHERE v.world_ms>=s.priorStart GROUP BY window,city,product)
 SELECT (SELECT scanned FROM cap) scanned,(SELECT ready FROM cap) ready,
 (SELECT count(*) FROM ops CROSS JOIN s WHERE world_ms>=s.priorStart AND op='plant' AND seedSource='farm') seedObserved,
 (SELECT count(*) FROM ops CROSS JOIN s WHERE world_ms>=s.priorStart AND op='deliver') buybackObserved,
 (SELECT count(*) FROM ops CROSS JOIN s WHERE world_ms>=s.priorStart AND op='reap') harvestObserved,
 (SELECT json_group_array(json_object('window',window,'city',city,'product',product,${keys.map(k=>quote(k)+','+k).join(',')})) FROM grouped) groups`;
 return {sql,params:[h.epochId,h.epochAt,h.worldVersion,h.worldMs,start,prior],period:{currentStart:start,closedStart:prior===start?null:prior,observedThrough:h.worldMs}};
}
export function reconcileFarmCosts(raw,h,authority){
 if(authority!==farmCostAuthority||!scope(h)||raw?.ready!==1||![raw.scanned,raw.seedObserved,raw.buybackObserved,raw.harvestObserved].every(nat)||raw.scanned>capLimit)return null;
 const period=farmCostQuery(h).period;let groups;try{groups=JSON.parse(raw.groups)}catch{return null}
 if(!Array.isArray(groups)||groups.length>63*crops.length*2)return null;
 const seen=new Set(),sum={seedSales:0,buybackReceipts:0,harvestedBatches:0},out=[];
 for(const r of groups){
  const crop=byCrop.get(r.product),k=[r.window,r.city,r.product].join('/');
  if(!crop||!nat(r.city)||r.city>=63||!['current','closed'].includes(r.window)||(r.window==='closed'&&period.closedStart===null)||seen.has(k)||!keys.every(k=>nat(r[k]))||
   r.seedSales+r.buybackReceipts+r.harvestedBatches===0||r.seedCashIn!==r.seedSales*crop.cost||
   r.buybackUnits<r.buybackReceipts||r.buybackUnits>20*r.buybackReceipts||r.buybackCashOut!==r.buybackUnits*crop.bid||
   r.harvestYieldUnits!==r.harvestedBatches*crop.yieldUnits||r.purchasedSeedBatches+r.retainedSeedBatches!==r.harvestedBatches||
   r.matchedSeedCashPaid!==r.purchasedSeedBatches*crop.cost)return null;
  seen.add(k);for(const f of Object.keys(sum)){sum[f]+=r[f];if(!nat(sum[f]))return null}
  out.push({window:r.window,city:r.city,counterIndex:r.city*12+10,product:r.product,
   seedSales:r.seedSales?{entries:r.seedSales,cashIn:r.seedCashIn}:null,
   buyback:r.buybackReceipts?{entries:r.buybackReceipts,acquiredUnits:r.buybackUnits,cashOut:r.buybackCashOut}:null,
   harvest:r.harvestedBatches?{batches:r.harvestedBatches,catalogYieldUnits:r.harvestYieldUnits,purchasedSeedBatches:r.purchasedSeedBatches,
    retainedSeedBatches:r.retainedSeedBatches,matchedPurchasedSeedCashPaid:r.purchasedSeedBatches?r.matchedSeedCashPaid:null,retainedSeedCostBasis:null,
    totalProductionCost:null,realizedBatchSales:null}:null});
 }
 if(sum.seedSales>raw.seedObserved||sum.buybackReceipts>raw.buybackObserved||sum.harvestedBatches>raw.harvestObserved)return null;
 return {schema:'xl5-formal-farm-cost-reconciliation-v1',formal:true,readOnly:true,unit:'federation-coin',
  epochId:h.epochId,epochAt:h.epochAt,worldVersion:h.worldVersion,worldMs:h.worldMs,period,
  coverage:{scannedReceipts:raw.scanned,seedObserved:raw.seedObserved,seedVerified:sum.seedSales,buybackObserved:raw.buybackObserved,
   buybackVerified:sum.buybackReceipts,harvestObserved:raw.harvestObserved,harvestVerified:sum.harvestedBatches},
  groups:out,district:null,costOfGoodsSold:null,actualFirmProfit:null,actualFarmProfit:null,gdp:null,
  basis:'Original authorized counter receipts; seller buyback is pooled basket, not lot provenance. Harvest matching seed cash is historical input at plant, not an extra expense in harvest period. Counter buyback is inventory acquisition, not automatically COGS.'};
}
export async function readFarmCosts(db,h,authority){
 if(authority!==farmCostAuthority||!db?.batch)return null;const q=farmCostQuery(h);if(!q)return null;
 const pin=db.prepare("SELECT 1 ok FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=? AND json_extract(body,'$.format')=2").bind(h.worldVersion,h.worldMs);
 try{const batch=await db.batch([pin,db.prepare(q.sql).bind(...q.params),pin]);
 if(batch[0]?.results?.[0]?.ok!==1||batch[2]?.results?.[0]?.ok!==1)return null;
 return reconcileFarmCosts(batch[1]?.results?.[0],h,authority)}catch{return null}
}

// Exact owner-only lazy mount, with existing committed head and canonical geography supplied by statistics.
function regionalFarmCostView(raw,territories){
 if(!raw||raw.schema!=='xl5-formal-farm-cost-reconciliation-v1'||raw.formal!==true||raw.readOnly!==true||!Array.isArray(territories)||territories.length!==372)return null;
 const all=new Map(territories.map(t=>[t.id,t])),cities=territories.filter(t=>t.tier==='city'),states=territories.filter(t=>t.tier==='state'),federal=territories.filter(t=>t.tier==='federal'),districts=territories.filter(t=>t.tier==='district');
 if(all.size!==372||cities.length!==63||states.length!==12||federal.length!==1||federal[0].id!=='YD'||districts.length!==296||
  !states.every(t=>t.parentId==='YD')||!cities.every(t=>all.get(t.parentId)?.tier==='state')||!districts.every(t=>all.get(t.parentId)?.tier==='city'))return null;
 const rows=new Map([...federal,...states,...cities].map(t=>[t.id,{id:t.id,tier:t.tier,name:t.name,current:new Map(),closed:new Map()}]));
 const unpack=g=>({seedSales:g.seedSales?.entries??0,seedCashIn:g.seedSales?.cashIn??0,buybackReceipts:g.buyback?.entries??0,buybackUnits:g.buyback?.acquiredUnits??0,buybackCashOut:g.buyback?.cashOut??0,
 harvestedBatches:g.harvest?.batches??0,harvestYieldUnits:g.harvest?.catalogYieldUnits??0,purchasedSeedBatches:g.harvest?.purchasedSeedBatches??0,retainedSeedBatches:g.harvest?.retainedSeedBatches??0,matchedSeedCashPaid:g.harvest?.matchedPurchasedSeedCashPaid??0});
 const zero=()=>Object.fromEntries(keys.map(k=>[k,0]));
 const add=(a,b)=>{for(const k of keys){a[k]+=b[k];if(!nat(a[k]))throw Error('farm regional aggregate overflow')}return a};
 for(const g of raw.groups){
  const city=cities[g.city],state=all.get(city?.parentId);
  if(!city||!state||!byCrop.has(g.product)||g.counterIndex!==g.city*12+10||!['current','closed'].includes(g.window))return null;
  const a=unpack(g);
  for(const id of [city.id,state.id,'YD']){const m=rows.get(id)[g.window];m.set(g.product,add(m.get(g.product)??zero(),a));}
 }
 const project=a=>({seedSales:a.seedSales?{entries:a.seedSales,cashIn:a.seedCashIn}:null,buyback:a.buybackReceipts?{entries:a.buybackReceipts,acquiredUnits:a.buybackUnits,cashOut:a.buybackCashOut}:null,
 harvest:a.harvestedBatches?{batches:a.harvestedBatches,catalogYieldUnits:a.harvestYieldUnits,purchasedSeedBatches:a.purchasedSeedBatches,retainedSeedBatches:a.retainedSeedBatches,
  matchedPurchasedSeedCashPaid:a.purchasedSeedBatches?a.matchedSeedCashPaid:null,retainedSeedCostBasis:null,totalProductionCost:null,realizedBatchSales:null}:null});
 const window=m=>m.size?{...project([...m.values()].reduce(add,zero())),products:[...m].map(([product,a])=>({product,...project(a)}))}:null;
 const national=rows.get('YD'),tot=[...national.current.values(),...national.closed.values()].reduce(add,zero());
 if(tot.seedSales!==raw.coverage.seedVerified||tot.buybackReceipts!==raw.coverage.buybackVerified||tot.harvestedBatches!==raw.coverage.harvestVerified)return null;
 const regions=[...rows.values()].map(r=>({id:r.id,tier:r.tier,name:r.name,status:r.current.size||r.closed.size?'verified-recorded-sample':'unknown-no-matched-evidence',current:window(r.current),closed:window(r.closed)}));
 return {ok:true,schema:'xl5-formal-farm-cost-regions-v1',formal:true,readOnly:true,modelOnly:false,unit:'federation-coin',epochId:raw.epochId,epochAt:raw.epochAt,worldVersion:raw.worldVersion,worldMs:raw.worldMs,
  period:raw.period,coverage:raw.coverage,regions,district:null,costOfGoodsSold:null,actualFirmProfit:null,actualFarmProfit:null,gdp:null};
}
let pendingFarmCosts=null;
export async function readOwnerFarmCosts(env,{readHead,validHead,territories}={}){
 const db=env?.XILE_DB,active=()=>env?.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.XILE_DB===db;
 if(!db?.batch||!active()||typeof readHead!=='function'||typeof validHead!=='function')return null;
 try{
  const h=await readHead();
  if(!active()||!validHead(h,h)||!scope(h)||h.tick!==Math.floor(h.worldMs/14400000))return null;
  const k=JSON.stringify(h);let timer,raw;
  if(pendingFarmCosts){
   if(pendingFarmCosts.db!==db||pendingFarmCosts.k!==k)return null;
   raw=await pendingFarmCosts.promise;
  }else{
   const promise=Promise.race([readFarmCosts(db,h,farmCostAuthority),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),4500)})]).finally(()=>{if(timer!==undefined)clearTimeout(timer)});
   const pending={db,k,promise};pendingFarmCosts=pending;
   try{raw=await promise}finally{if(pendingFarmCosts===pending)pendingFarmCosts=null}
  }
  if(!raw||!active()||!validHead(await readHead(),h)||raw.worldVersion!==h.worldVersion||raw.worldMs!==h.worldMs||raw.epochId!==h.epochId||raw.epochAt!==h.epochAt)return null;
  return regionalFarmCostView(raw,territories);
 }catch{return null}
}
