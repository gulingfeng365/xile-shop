// Reconstruct the signed door-to-door times behind each of the 70
// resident-feasible comparisons and reconcile them to the earlier study.
import assert from 'node:assert/strict';
import {hash,put} from '../artifact.mjs';
import {hydrography,retainedWorld} from '../settlement-audit.mjs';
import {routingContext} from '../station-metrics.mjs';
import {corridorSource,reviewedScreen,screenHash} from './evidence.mjs';
import {readReach,reachHash,residentOptions} from './reach-proof.mjs';
import {requirements} from './catchment.mjs';
import {reference,servicePath} from './journey.mjs';
import {tariff} from './fare.mjs';
import {projections,ridership} from './ridership.mjs';

export function measure(area,address,row,comparison,ctx,fares){
  const d=requirements(area,row),prior=reference(d,ctx,fares);
  const visit=servicePath(ctx,comparison.option,fares);
  const pairs=d.homes.map(h=>({id:h.id,weight:h.units,before:prior(h,d.shop),
    after:[visit(h,d.shop),visit(d.shop,h,true)]}));
  assert.equal(hash(pairs),comparison.assignmentDigest,'route census drift');
  const estimate=ridership(row,address,pairs);
  assert.equal(estimate.quota.meanMs,comparison.cost.meanDelayMs);
  assert(Math.abs(estimate.quota.delayMinutes-comparison.cost.passengerMinutes)<.003);
  return {district:row.district,line:row.line,option:comparison.option,
    assignment:comparison.assignmentDigest,estimate};
}

export async function measureAll(source,screen,reach,progress=()=>{}){
  const lookup=await projections(source),world=retainedWorld(source.artifact),water=hydrography(),fares=await tariff();
  const active=reach.rows.filter(r=>r.trials.some(residentOptions)),rows=[];
  for(const [district,requests] of Map.groupBy(active,r=>r.district)){
    const area=source.district(district);
    const address=lookup(area,requests.map(r=>screen.index.get(r.line)));
    const ctx=routingContext(area.shard,world,water,{pin:area.pin});
    for(const request of requests)for(const option of request.trials.filter(residentOptions)){
      const row=screen.index.get(request.line);
      rows.push(measure(area,address,row,option,ctx,fares));
    }
    progress({district,checked:rows.length});
  }
  assert.equal(rows.length,70);assert.equal(active.length,67);
  const wins=key=>rows.filter(q=>q.estimate[key].meanMs!=null&&q.estimate[key].meanMs<=0).length;
  const stats={branches:active.length,options:rows.length,
    projectedFaster:wins('projected'),unitFaster:wins('quota'),capacityFaster:wins('allBeds')};
  return {mode:'aggregate-planning-scenarios',pin:source.pin,screenHash,reachHash,tariff:fares.digest,stats,rows};
}
if(import.meta.main){
  const [doors,housing,screen,access,out]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/timed.mjs DOORS TWO_STOPS SCREEN REACH OUT');
  let n=0;
  const report=await measureAll(corridorSource(doors,housing),reviewedScreen(screen),readReach(access),q=>{
    if(++n%10===0)console.error(q);
  });
  put(out,report);console.log({digest:hash(report),...report.stats});
}
