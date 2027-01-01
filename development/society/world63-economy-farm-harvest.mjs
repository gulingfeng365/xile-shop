// Original #497 farm's immutable plant/reap receipts, in the existing owner
// regional economics SELECT. No sales amount becomes agricultural output.
// Production is actual matched harvested batches; units are derived using
// the original crop rule catalog, not an independently recorded quantity.
import {crops,beds,outdoorFarm} from '../../site/city2d-farm-crops.js';
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const catalog=Object.freeze(crops.map(c=>Object.freeze({name:c.name,minutes:c.minutes,yieldUnits:c.yieldUnits,cost:c.cost})));
const catalogueByName=new Map(catalog.map(c=>[c.name,c]));
// SQL contains only the server-owned original catalog, never browser input.
const quote=x=>"'"+x.replaceAll("'","''")+"'";
export function extendRegionalFarmHarvestSQL(original){
 const a="\n selected AS (SELECT * FROM typed UNION ALL SELECT * FROM farm UNION ALL SELECT * FROM housing),",
  b="'entries',entries,'amount',amount,'quantity',quantity)) FROM g) groups";
 if(typeof original!=='string'||original.split(a).length!==2||original.split(b).length!==2)return null;
 const cte=`
 harvest_catalog AS (SELECT json_extract(value,'$.name') product,json_extract(value,'$.minutes') minutes,
 json_extract(value,'$.yieldUnits') yieldUnits,json_extract(value,'$.cost') cost FROM json_each(${quote(JSON.stringify(catalog))})),
 farm_history AS MATERIALIZED (
 SELECT r.actor,r.request_id,r.version,r.world_ms,r.delta,
 CASE WHEN json_valid(r.command) THEN r.command ELSE '{}' END obj
 FROM raw r CROSS JOIN cap CROSS JOIN s WHERE cap.ready AND r.actor<>'' AND r.world_ms BETWEEN s.epochAt AND s.worldMs
 AND r.version<=s.worldVersion AND r.version>CASE WHEN s.epochId='national-initial-world.formal.v2' THEN 2 ELSE 1 END
 AND CASE WHEN json_valid(r.command) THEN json_extract(r.command,'$.type')='produce' ELSE 0 END),
 farm_ops AS MATERIALIZED (
 SELECT f.*,json_extract(obj,'$.op') phase,json_extract(obj,'$.scope') roleScope,
 json_extract(obj,'$.city') cityIndex,json_extract(obj,'$.item') product,json_extract(obj,'$.slot') plotSlot,
 json_extract(obj,'$.revision') revision,coalesce(json_extract(obj,'$.site'),'indoor') site,
 json_extract(obj,'$.batch') cropBatch,json_extract(obj,'$.source') seedSource,json_extract(obj,'$.price') price,
 count(*) OVER(PARTITION BY actor,json_extract(obj,'$.scope'),json_extract(obj,'$.revision')) revisionUses
 FROM farm_history f WHERE json_extract(obj,'$.type')='produce'),
 harvest_eligible AS MATERIALIZED (
 SELECT o.*,c.minutes,c.yieldUnits,c.cost FROM farm_ops o JOIN harvest_catalog c USING(product)
 WHERE revisionUses=1 AND json_type(obj,'$.scope')='text' AND length(roleScope)=64 AND roleScope NOT GLOB '*[^0-9a-f]*'
 AND json_type(obj,'$.request')='text' AND json_extract(obj,'$.request')=request_id
 AND json_type(obj,'$.city')='integer' AND cityIndex BETWEEN 0 AND 62
 AND json_type(obj,'$.slot')='integer' AND plotSlot BETWEEN 0 AND ${beds-1}
 AND json_type(obj,'$.revision')='integer' AND revision BETWEEN 0 AND 9007199254740990
 AND ((json_type(obj,'$.site') IS NULL OR json_type(obj,'$.site')='text') AND
 (site='indoor' OR (site=${quote(outdoorFarm.id)} AND cityIndex=${outdoorFarm.city})))
 AND typeof(delta)='integer'),
 harvest_plants AS MATERIALIZED (
 SELECT * FROM harvest_eligible WHERE phase='plant' AND json_type(obj,'$.price')='integer'
 AND ((seedSource='farm' AND site='indoor' AND price=cost AND delta=-cost)
 OR (seedSource='basket' AND price=0 AND delta=0 AND json_type(obj,'$.expected')='integer' AND json_extract(obj,'$.expected')>0))),
 harvest_reaps AS MATERIALIZED (
 SELECT *,count(*) OVER(PARTITION BY actor,roleScope,cropBatch) batchUses
 FROM harvest_eligible WHERE phase='reap' AND delta=0 AND json_type(obj,'$.batch')='integer' AND cropBatch BETWEEN 1 AND revision),
 harvested AS MATERIALIZED (
 SELECT r.actor,r.request_id,r.cityIndex,r.product,r.site,r.yieldUnits,p.seedSource,
 CASE WHEN r.world_ms>=s.currentStart THEN 'current' ELSE 'closed' END window
 FROM harvest_reaps r CROSS JOIN s JOIN harvest_plants p ON p.actor=r.actor AND p.roleScope=r.roleScope
 AND p.cityIndex=r.cityIndex AND p.product=r.product AND p.plotSlot=r.plotSlot AND p.site=r.site
 AND p.revision+1=r.cropBatch AND p.version<r.version AND r.world_ms>=p.world_ms+p.minutes*60000
 WHERE r.batchUses=1 AND r.world_ms>=coalesce(s.closedStart,s.currentStart)
 AND NOT EXISTS(SELECT 1 FROM harvest_plants p2 WHERE p2.actor=p.actor AND p2.roleScope=p.roleScope
 AND p2.plotSlot=p.plotSlot AND p2.version>p.version AND p2.version<r.version)),
 harvest_groups AS (
 SELECT window,cityIndex,product,count(*) entries,sum(yieldUnits) catalogYieldUnits,
 sum(seedSource='farm') purchasedSeedBatches,sum(seedSource='basket') retainedSeedBatches
 FROM harvested GROUP BY window,cityIndex,product),`;
 return original.replace(a,cte+a).replace(b,b+`,
 (SELECT count(*) FROM farm_ops CROSS JOIN s WHERE phase='reap' AND world_ms>=coalesce(s.closedStart,s.currentStart)) harvestObserved,
 (SELECT count(*) FROM harvested) harvestVerified,
 (SELECT json_group_array(json_object('window',window,'cityIndex',cityIndex,'product',product,'entries',entries,
 'catalogYieldUnits',catalogYieldUnits,'purchasedSeedBatches',purchasedSeedBatches,'retainedSeedBatches',retainedSeedBatches)) FROM harvest_groups) harvestGroups`);
}
export function buildRegionalFarmHarvest(head,raw,territories){
 if(raw?.ready!==1||!nat(raw.harvestObserved)||!nat(raw.harvestVerified)||raw.harvestVerified>raw.harvestObserved||
  !Array.isArray(territories)||territories.length!==372||territories.some(t=>!t||typeof t.id!=='string'||!t.id))return null;
 const all=new Map(territories.map(t=>[t.id,t])),cities=territories.filter(t=>t.tier==='city');
 if(all.size!==372||cities.length!==63||territories.filter(t=>t.tier==='district').length!==296||territories.filter(t=>t.tier==='state').length!==12||territories.filter(t=>t.tier==='federal').length!==1)return null;
 for(const t of territories){const parent={district:'city',city:'state',state:'federal'}[t.tier];if(parent&&all.get(t.parentId)?.tier!==parent||t.tier==='federal'&&t.parentId!=null)return null;}
 let groups;try{groups=JSON.parse(raw.harvestGroups)}catch{return null}
 if(!Array.isArray(groups)||groups.length>63*catalog.length*2)return null;
 const byArea=new Map(territories.map(t=>[t.id,new Map()])),seen=new Set(),keys=['entries','catalogYieldUnits','purchasedSeedBatches','retainedSeedBatches'];let verified=0;
 for(const g of groups){
  if(!g)return null;
  const crop=catalogueByName.get(g.product),city=cities[g.cityIndex],k=JSON.stringify([g.window,g.cityIndex,g.product]);
  if(!crop||!city||!nat(g.cityIndex)||!['current','closed'].includes(g.window)||seen.has(k)||!keys.every(k=>nat(g[k]))||
   !g.entries||g.catalogYieldUnits!==g.entries*crop.yieldUnits||g.purchasedSeedBatches+g.retainedSeedBatches!==g.entries)return null;
  seen.add(k);verified+=g.entries;if(!nat(verified))return null;
  const bucket=JSON.stringify([g.window,g.product]);let t=city;
  while(t){
   const m=byArea.get(t.id),r=m.get(bucket)??{window:g.window,product:g.product,entries:0,catalogYieldUnits:0,purchasedSeedBatches:0,retainedSeedBatches:0};
   for(const field of keys){r[field]+=g[field];if(!nat(r[field]))return null}
   m.set(bucket,r);t=all.get(t.parentId);
  }
 }
 if(verified!==raw.harvestVerified)return null;
 return {schema:'xl5-formal-farm-harvest-v1',formal:true,readOnly:true,visibility:'owner',
  worldVersion:head.worldVersion,worldMs:head.worldMs,epochId:head.epochId,epochAt:head.epochAt,
  source:'committed-farm-plant-reap-receipts',observed:raw.harvestObserved,verified,unresolved:raw.harvestObserved-verified,
  quantityBasis:'original-crop-rule-yield-not-posted-quantity',turnoverCents:null,valueAddedCents:null,formalGdpCents:null,
  regions:territories.map(t=>({id:t.id,tier:t.tier,records:[...byArea.get(t.id).values()],status:byArea.get(t.id).size?'verified-harvest-batch-sample':'unknown',districtAttribution:false}))};
}
