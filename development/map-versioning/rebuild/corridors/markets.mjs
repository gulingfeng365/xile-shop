// Evaluate an explicitly offered equivalent store only after the old
// destination and both old street mouths remain physically reachable.
// No lease, inventory, opening hours or operator rights are implied.
import assert from 'node:assert/strict';
import {hash,put} from '../artifact.mjs';
import {hydrography,retainedWorld} from '../settlement-audit.mjs';
import {dist,precision} from '../station-scan.mjs';
import {policy} from '../station-policy.mjs';
import {routingContext} from '../station-metrics.mjs';
import {readBlock} from '../../../../site/city2d-rebuild-district.js';
import {isRetailStore} from '../../../../site/city2d-rebuild-services.js';
import {corridorSource,reviewedScreen,screenHash} from './evidence.mjs';
import {readReach,reachHash,residentOptions} from './reach-proof.mjs';
import {tariff} from './fare.mjs';
import {railGates,requirements} from './catchment.mjs';
import {assess,reference,servicePath} from './journey.mjs';

export function equivalent(prior,store){
  return prior.id!==store.id&&prior.settlementId===store.settlementId&&prior.district===store.district&&
    isRetailStore(prior.spec)&&isRetailStore(store.spec)&&prior.spec.type===store.spec.type&&
    prior.spec.capacity.unit===store.spec.capacity.unit&&store.spec.capacity.amount>=prior.spec.capacity.amount;
}
export function retail(area){
  const {shard}=area,tags=shard.specs.map(isRetailStore),result=[];
  const test=i=>tags[i<0?shard.legacy[-i-1][1]:i];
  for(const p of shard.places)for(const r of p.blocks)if(r[5].some(test)||r[6].some(test))
    for(const lot of readBlock(shard,p,r).lots)if(isRetailStore(lot.spec))result.push(lot);
  return result;
}
// A planning comparison, not an occupancy measurement. Count each original
// household assignment once and do not infer unmeasured shop vacancies.
export function storeLoad(area,ids){
  const totals=new Map([...ids].map(id=>[id,0])),seen=new Set();
  function add(id,shop){
    if(!totals.has(shop))return;
    assert(!seen.has(id));seen.add(id);
    const h=area.view.locate(id);
    assert(h.spec.kind==='housing');
    totals.set(shop,totals.get(shop)+h.spec.units);
  }
  for(const row of area.proof){
    for(const [h,s] of row.walk)add(h,s);
    for(const [h,s] of row.transfers)add(h,s);
  }
  for(const users of area.users.values())for(const {id,shop} of users)add(id,shop);
  return totals;
}

const rank=(a,b)=>Math.max(...a.streetMs)-Math.max(...b.streetMs)||a.cost.afterMs-b.cost.afterMs;
function possibilities(demand,line,stores,exits){
  const original=line.trials.filter(q=>q.cost).sort(rank);
  const list=[];
  if(!original.length)return list;
  for(const store of stores){
    if(!equivalent(demand.shop,store))continue;
    if(demand.homes.every(h=>dist(h.point,store.point)<=policy.maxLegM))
      list.push({original:original[0],option:{mode:'walk'},store});
    for(const prior of original)if(prior.option.mode==='metro'){
      const gate=exits.get(prior.option.exit);
      if(dist(gate.point,store.point)+gate.accessM<=policy.maxLegM)
        list.push({original:prior,option:prior.option,store});
    }
  }
  return list;
}

function marketTrip(ctx,demand,fares,change,runHost=false){
  const {original,option,store}=change;
  const street=servicePath(ctx,original.option,fares,runHost),offer=servicePath(ctx,option,fares,runHost);
  return (from,to,back)=>{
    if(from.id===demand.shop.id)return offer(store,to,back);
    if(to.id===demand.shop.id)return offer(from,store,back);
    return street(from,to,back);
  };
}

export async function marketReview(source,screen,access,progress=()=>{}){
  const world=retainedWorld(source.artifact),water=hydrography(),fares=await tariff();
  const eligible=access.rows.map(r=>({...r,trials:r.trials.filter(residentOptions)})).filter(r=>r.trials.length);
  const rows=[],reasons={};
  let surveyed=0,tested=0,physical=0,faster=0;
  for(const [district,lines] of Map.groupBy(eligible,r=>r.district)){
    const area=source.district(district),stores=retail(area),exits=new Map(railGates(area).map(g=>[g.entry,g]));
    const choices=[],pressure=new Set();
    for(const line of lines){
      const demand=requirements(area,screen.index.get(line.line));
      const options=possibilities(demand,line,stores,exits);
      if(!options.length)continue;
      surveyed++;choices.push({line,demand,options});pressure.add(demand.shop.id);
      for(const c of options)pressure.add(c.store.id);
    }
    if(!choices.length)continue;
    const counts=storeLoad(area,pressure);
    const ctx=routingContext(area.shard,world,water,{pin:area.pin});
    for(const {line,demand,options} of choices){
      const prior=reference(demand,ctx,fares);
      const results=[];
      for(const change of options){
        tested++;
        const {store,option,original}=change;
        const result=assess(demand,area.places,prior,marketTrip(ctx,demand,fares,change),{checkResidents:true});
        const issue=result.reason??'complete';
        reasons[issue]=1+(reasons[issue]??0);
        if(!result.cost)continue;
        physical++;
        if(result.cost.afterMs>=original.cost.afterMs)continue;
        faster++;
        const before=counts.get(demand.shop.id),additional=demand.row.units,priorUnits=counts.get(store.id);
        const pressureBefore=before/demand.shop.spec.capacity.amount;
        const pressureAfter=(priorUnits+additional)/store.spec.capacity.amount;
        results.push({store:store.id,name:store.name,option,original:original.option,oldDoorCost:original.cost,
          before,priorUnits,additional,pressureBefore:precision(pressureBefore),pressureAfter:precision(pressureAfter),
          capacityReview:pressureAfter<=pressureBefore,...result});
      }
      if(results.length)rows.push({district,line:line.line,oldStore:demand.shop.id,results});
    }
    progress({district,surveyed,tested,physical,faster});
  }
  const offers=rows.flatMap(r=>r.results),usable=offers.filter(q=>q.capacityReview&&residentOptions(q)).length;
  return {mode:'nonbinding-retail-options',pin:source.pin,screenHash,reachHash,tariff:fares.digest,
    summary:{eligible:eligible.length,surveyed,tested,physical,faster,branches:rows.length,usable,reasons},rows};
}
if(import.meta.main){
  const [doors,housing,screen,access,out]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/markets.mjs DOORS TWO_STOPS SCREEN REACH OUT');
  let n=0;
  const report=await marketReview(corridorSource(doors,housing),reviewedScreen(screen),readReach(access),q=>{
    if(++n%20===0)console.error(q);
  });
  put(out,report);console.log({digest:hash(report),...report.summary});
}
