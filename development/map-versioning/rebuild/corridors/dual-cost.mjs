import assert from 'node:assert/strict';
import {hash} from '../artifact.mjs';
import {compare,rejection} from '../station-policy.mjs';
import {routingContext} from '../station-metrics.mjs';
import {precision} from '../station-scan.mjs';
import {requirements} from './catchment.mjs';
import {priorityRow,reference,servicePath} from './journey.mjs';
import {isolated} from './trial.mjs';

function best(paths,a,b,old){
  const choices=[];
  for(const {entry,exit,go} of paths){
    const outward=go(a,b);if(!outward)continue;
    const home=go(b,a,true);if(!home)continue;
    const after=[outward,home],change=after.map((r,i)=>r.expectedMs-old[i].expectedMs);
    if(after.some((r,i)=>r.fare>old[i].fare))continue;
    choices.push({entry,exit,after,mean:(change[0]+change[1])/2,max:Math.max(...change)});
  }
  return choices.sort((a,b)=>a.mean-b.mean||a.max-b.max)[0];
}

// Retain a single reversible entrance pair per building. A former
// platform that becomes a secondary entrance remains a working option.
export function pricePair(area,trial,line,condition,world,water,fares,runHost=false){
  const {option,row}=condition;
  const d=requirements(area,row),r=priorityRow(d,area.places);
  const old=routingContext(area.shard,world,water,{pin:area.pin});
  const fresh=routingContext(trial,world,water,{pin:isolated(area.pin,trial)});
  const before=reference(d,old,fares,runHost);
  const paths=[];
  for(const x of [d.entry.id,option.entry])for(const y of [d.exit.id,option.exit]){
    const request={mode:'metro',lines:[line.id],entry:x,exit:y};
    paths.push({...request,go:servicePath(fresh,request,fares,runHost)});
  }
  const sameEntrances=best([paths[0]],d.entry,d.exit,before(d.entry,d.exit));
  const street=best(paths,d.entry,d.exit,before(d.entry,d.exit));
  if(!street||!sameEntrances)return {reason:'original-gate-closed'};
  const pairs=[],routeByHome=new Map(),selected=new Map();
  let fare=0,maxWalk=0;
  for(const h of d.homes){
    const prior=before(h,d.shop),visit=best(paths,h,d.shop,prior);
    if(!visit)return {reason:'unserved'};
    const {entry,exit,after}=visit;
    for(const v of after){fare=Math.max(fare,v.fare);maxWalk=Math.max(maxWalk,v.entryM,v.exitM)}
    pairs.push({id:h.id,weight:h.units,before:prior,after});
    routeByHome.set(h.id,[line.id,entry,exit,d.shop.id]);
    const key=entry+'/'+exit,group=selected.get(key)??{entry,exit,homes:0,units:0};
    group.homes++;group.units+=h.units;selected.set(key,group);
  }
  const cost=compare(r,pairs),reason=rejection(r,cost);
  const choices=[...selected.values()];
  const stock=choices.filter(q=>q.entry===d.entry.id||q.exit===d.exit.id).reduce((n,q)=>n+q.homes,0);
  return {routeByHome,service:{cost,individualAndMean:!reason||reason==='demand',referenceBudget:!reason,
    oldGateMs:Math.ceil(sameEntrances.max),bestGateMs:Math.ceil(street.max),choiceMeanMs:Math.ceil(street.mean),
    homes:d.homes.length,units:r.units,originalEntranceHomes:stock,choices,fare,maxWalkM:precision(maxWalk),
    proof:hash(pairs)}};
}

export function recommendedRoutes(area,trial,source,routeByHome){
  const routes=[],keys=new Map(),remaining=new Set(routeByHome.keys());
  const doors=trial.shopping.doors.map(([id,i])=>{
    const chosen=routeByHome.get(id)??trial.shopping.routes[i];
    remaining.delete(id);
    const key=JSON.stringify(chosen);
    if(!keys.has(key))keys.set(key,routes.push(chosen)-1);
    return [id,keys.get(key)];
  });
  assert.equal(remaining.size,0);
  const regional=trial.metro.regional.map(r=>{
    const q=routeByHome.get(r.sourceDoor);
    if(!q)return r;
    assert(r.kind==='local'&&q[3]===r.targetDoor);
    return {...r,line:q[0],entryId:q[1],exitId:q[2]};
  });
  assert.equal(doors.length,area.shard.shopping.doors.length);
  assert.equal(routeByHome.size,area.users.get(source.id).length);
  return {...trial,shopping:{...trial.shopping,routes,doors},metro:{...trial.metro,regional}};
}
