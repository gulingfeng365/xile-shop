// Recalculate from geometry. No supplied cost, time, cohort count or
// "replacement" label can establish that a journey is still feasible.
import assert from 'node:assert/strict';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {planFootway} from '../../../site/city2d-rebuild-itinerary.js';
import {createRebuildMetro} from '../../../site/city2d-rebuild-metro.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {replay} from './itinerary-audit.mjs';
import {checkedGround,pairCost} from './station-reuse.mjs';
import {compare,policy} from './station-policy.mjs';
import {precision,parentPin,dist,radiusM} from './station-scan.mjs';

export function routingContext(shard,world,water,{pin=parentPin,runHost=false,cache=true}={}){
  const view=openDistrict(shard,{cacheLimit:512});
  const lines=new Map(shard.metro.lines.map(l=>[l.id,l]));
  const motionMs=17982110634;
  const clock=()=>({protocol:railMotionProtocol,worldMs:motionMs*50,motionMs,rate:50,revision:1,paused:false});
  const metro=createRebuildMetro({pin,clock,lines:[...lines.values()]});
  return {pin,view,metro,lines,runHost,ground:checkedGround(view,world,water,cache),old:new Map()};
}
function walkPair(ctx,a,b){
  const paths=[];
  for(const [from,to] of [[a,b],[b,a]]){
    const plan=planFootway({pin:ctx.pin,ground:ctx.ground,from,to,walkLimitM:policy.maxLegM});
    if(!plan||plan.mode!=='walk'||plan.distanceM>policy.maxLegM)return null;
    if(ctx.runHost)replay(plan,[],ctx.ground);
    paths.push({entryM:plan.distanceM,exitM:0,expectedMs:plan.durationMs,
      passages:plan.legs.filter(l=>l.kind==='passage').map(l=>l.lineId)});
  }
  return paths;
}
function ridePair(ctx,service,a,b){
  const line=ctx.lines.get(service.line);
  const gates=[service.entryId,service.exitId].map(id=>line?.stations.find(s=>s.id===id));
  if(!line||gates.some(g=>!g)||gates[0]===gates[1])return null;
  return pairCost(ctx,line,...gates,a,b);
}
function replacement(ctx,s,a,b){
  return s.line?ridePair(ctx,s,a,b):walkPair(ctx,a,b);
}
// People other than shoppers can arrive on either side of the station.
// Require a two-way alternative between both former street access points,
// including the entry and exit if the replacement is a working train.
export function corridor(before,after,row,service){
  const [a,b]=before.lines.get(row.line).stations;
  if(service.line){
    const line=after.lines.get(service.line);
    if(!line||line.stations.length!==2||line.id===row.line||line.undersea)return null;
    const ends=[service.entryId,service.exitId].map(id=>line.stations.find(s=>s.id===id));
    const orig=before.lines.get(row.line);
    if(ends.some((s,i)=>!s||dist(line.track[s.trackIndex],orig.track[orig.stations[i].trackIndex])>=radiusM))return null;
  }
  const route=replacement(after,service,a,b);
  return route&&precision(Math.max(...route.flatMap(t=>[t.entryM,t.exitM])));
}

export function evaluate(before,after,row,users,option){
  if(row.reason||!users.length||users.length!==row.homes)return {reason:'missing-catchment'};
  const original=before.lines.get(row.line);
  const {service,overrides={}}=option;
  if(!service||row.kind==='rural'&&Object.keys(overrides).length)return {reason:'invalid-direction'};
  const shortcuts=[...new Map([service,...Object.values(overrides)].map(s=>[s.line??'walk',s])).values()];
  let maxCorridorM=Infinity;
  for(const s of shortcuts){
    const m=corridor(before,after,row,s);
    if(m!=null)maxCorridorM=Math.min(maxCorridorM,m);
  }
  if(maxCorridorM===Infinity)return {reason:'former-street-access'};
  const pairs=[],destinations=new Set(),passages=new Set(),unused=new Set(Object.keys(overrides));
  let originalShop=true;
  for(const u of users){
    const next=overrides[u.id]??service;
    unused.delete(u.id);
    const home=before.view.locate(u.id),shop=before.view.locate(u.shop);
    const goal=after.view.locate(next.targetDoor);
    if(!goal||!isRetailStore(goal.spec)||shop.spec.type!==goal.spec.type||
        goal.settlementId!==shop.settlementId)return {reason:'destination-changed'};
    if(goal.id!==shop.id)originalShop=false;
    destinations.add(goal.id);
    let prior=before.old.get(home.id);
    if(!prior){
      prior=pairCost(before,original,...original.stations,home,shop);
      if(!prior)return {reason:'unverified-parent'};
      before.old.set(home.id,prior);
    }
    const path=replacement(after,next,home,goal);
    if(!path)return {reason:'failed-round-trip'};
    for(const leg of path)for(const id of leg.passages??[])passages.add(id);
    pairs.push({id:home.id,weight:home.spec.units,before:prior,after:path});
  }
  assert.equal(unused.size,0,'foreign direction override');
  if(option.plots&&!passages.has('xlp-'+row.origin+'-'+row.store))return {reason:'unused-underpass'};
  return {originalShop,cost:{...compare(row,pairs),maxCorridorM},destinations:destinations.size};
}
