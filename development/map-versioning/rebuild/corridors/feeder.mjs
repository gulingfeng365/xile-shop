// CITY_NATIONAL=1 node corridors/feeder.mjs DOORS TWO_STOPS SCREEN REACH OUT
// Independent, hypothetical opening. An engineered circuit supplies no
// operator, timetable authorization, physical vehicle or boarding right.
import assert from 'node:assert/strict';
import {hash,put} from '../artifact.mjs';
import {hydrography,retainedWorld} from '../settlement-audit.mjs';
import {routingContext} from '../station-metrics.mjs';
import {precision} from '../station-scan.mjs';
import {corridorSource,reviewedScreen,screenHash} from './evidence.mjs';
import {readReach,reachHash,residentOptions} from './reach-proof.mjs';
import {requirements} from './catchment.mjs';
import {tariff} from './fare.mjs';
import {assess,reference} from './journey.mjs';
import {linkSources} from './surface-index.mjs';
import {surfacePath} from './surface-time.mjs';
import {limits,feederWorld,circuit,rings} from './feeder-geometry.mjs';

function rank(a,b){
  return Number(!residentOptions(a))-Number(!residentOptions(b))||
    a.cost.meanDelayMs-b.cost.meanDelayMs||a.cost.maxDelayMs-b.cost.maxDelayMs;
}
function schedule(row,spec,group){
  const {stations,calls,period}=group;
  const driveM=calls.reduce((s,c)=>s+c.length,0)/24;
  const travelMs=calls.map(c=>Math.ceil(c.travel));
  assert.equal(new Set(stations.map(g=>g.siteId)).size,2);
  return {spec,digest:hash(group),headwayMs:Math.ceil(period),driveM:precision(driveM),travelMs,
    points:stations.map(t=>t.street),dwellMs:9000,proposedBuses:1,originalTrains:row.fleet,
    busKmH:precision(driveM*3600/period),trainKmH:row.trainKmPerMotionHour};
}
export async function feederTrial(runtime,demand,area,ctx,fares){
  const candidates=await rings(runtime,demand);
  const prior=reference(demand,ctx,fares),results=[],rejected={};
  const log=reason=>{rejected[reason]=1+(rejected[reason]??0)};
  let physical=0,attempted=0,street=0;
  for(const {spec} of candidates.slice(0,limits.tries)){
    attempted++;
    const compiled=await circuit(runtime,spec,demand.row.district);
    if(compiled.reason){log(compiled.reason);continue}
    physical++;
    const {legs,group}=compiled;
    const tested=assess(demand,area.places,prior,surfacePath(ctx,runtime,legs,fares),{checkResidents:true});
    if(tested.streetMs)street++;
    if(!tested.cost){log(tested.reason??'incomplete');continue}
    assert.equal(tested.maxFare,1);
    results.push({...tested,scheduled:schedule(demand.row,spec,group)});
  }
  const audit={potential:candidates.length,attempted,physical,street,rejected,allDoors:results.length};
  if(!results.length)return {audit};
  const chosen=results.sort(rank)[0];
  const {legs,group}=await circuit(runtime,chosen.scheduled.spec,demand.row.district);
  assert.equal(hash(group),chosen.scheduled.digest);
  const replay=assess(demand,area.places,reference(demand,ctx,fares,true),
    surfacePath(ctx,runtime,legs,fares,true),{checkResidents:true});
  assert.deepEqual({...replay,scheduled:chosen.scheduled},chosen);
  return {audit,chosen};
}
export async function feederReview(source,screen,access,runtime,progress=()=>{}){
  const world=retainedWorld(source.artifact),water=hydrography(),fares=await tariff();
  const targets=access.rows.filter(r=>r.trials.some(residentOptions));
  const rows=[];
  for(const [district,list] of Map.groupBy(targets,r=>r.district)){
    const area=source.district(district),ctx=routingContext(area.shard,world,water,{pin:area.pin});
    ctx.ground=runtime.ownerGround(ctx.view,world,water);
    for(const {line} of list){
      const row=screen.index.get(line),demand=requirements(area,row);
      const rt=await feederWorld(runtime,demand.entry.point);
      const result=await feederTrial(rt,demand,area,ctx,fares);
      rows.push({line,district,...result});progress({district,line,checked:rows.length});
    }
  }
  const count=key=>rows.filter(q=>q.audit[key]>0).length;
  const selected=rows.filter(q=>q.chosen);
  const summary={tested:rows.length,possible:count('potential'),circuits:count('physical'),
    oldStreet:count('street'),allDoors:count('allDoors'),individualMean:selected.filter(r=>residentOptions(r.chosen)).length,
    faster:selected.filter(r=>r.chosen.cost.meanDelayMs<=0).length};
  return {mode:'unapproved-bus-design',activation:false,pin:source.pin,screenHash,reachHash,
    reservation:runtime.source,tariff:fares.digest,limits,dependencies:runtime.digests,summary,rows};
}
if(import.meta.main){
  const [doors,housing,screen,access,out]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/feeder.mjs DOORS TWO_STOPS SCREEN REACH OUT');
  const report=await feederReview(corridorSource(doors,housing),reviewedScreen(screen),readReach(access),
    await linkSources(),q=>{if(q.checked%10===0)console.error(q)});
  put(out,report);console.log({digest:hash(report),...report.summary});
}
