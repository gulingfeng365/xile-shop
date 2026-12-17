// Private, server-side timetable observation. Never grants a seat, attests a
// passenger's location, or authorizes settlement. No HTTP adapter imports it.
import {readClock} from './worker.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {readConfirmedRideGeometry} from './confirmed-bus-rides.mjs';
import {apricotBusAt,compileApricotBus} from '../../site/city2d-physical-bus.js';
import {national} from '../../site/city2d-grid.js';
const fail=code=>({ok:false,code});
const safe=n=>Number.isSafeInteger(n)&&n>=0;

export function apricotDoorObserver(env,serverWorld){
 // Compiled from the trusted current server map, not from a request or client
 // reported route. Only the published fixed-clock Apricot 6 short loop.
 const route=national&&typeof serverWorld?.at==='function'?compileApricotBus(serverWorld):null;
 const issued=new WeakSet();
 async function snapshot(){
  const clock=await readClock(env);
  if(clock.paused||clock.rate!==50||!safe(clock.revision))return null;
  const db=env.XILE_DB,epoch=await readWorld63Epoch(db);
  const world=await db.prepare(`SELECT version,json_extract(body,'$.now') AS processed
   FROM society_world WHERE singleton=1`).first();
  if(!epoch||!safe(world?.version)||!world.version||!safe(world.processed)||
   world.processed>clock.worldMs||epoch.world_ms>clock.worldMs)return null;
  return {clock,epoch:epoch.request_id+':'+epoch.world_ms,version:world.version};
 }
 async function sampleDoor(){
  if(!route)return fail('route-unavailable');
  try{
   const s=await snapshot();
   if(!s)return fail('live-clock-or-world-unavailable');
   const at=apricotBusAt(s.clock.worldMs/50,route);
   if(!at?.stopped||at.alightOnly||!safe(at.cycle))return fail('not-stopped');
   const index=route.stations.findIndex(q=>q.name===at.atStop);
   if(index<0||route.stations[1-index].name!==at.nextStop||
      ![at.doorX,at.doorY,at.footX,at.footY].every(Number.isFinite))return fail('door-unverified');
   const dwell=(route.cycleMs-route.legs[0].travel-route.legs[1].travel)/2;
   const stopPhase=at.cycle*route.cycleMs+(index?dwell+route.legs[0].travel:0);
   const opensWorldMs=Math.ceil(stopPhase*50),closesWorldMs=Math.ceil((stopPhase+dwell)*50);
   if(!safe(opensWorldMs)||!safe(closesWorldMs)||s.clock.worldMs<opensWorldMs||s.clock.worldMs>=closesWorldMs)
    return fail('door-unverified');
   const digest=await readConfirmedRideGeometry(route);
   if(!digest)return fail('geometry-unverified');
   const evidence=Object.freeze({ok:true,kind:'timetable-door-only',route:route.key,vehicleId:route.key,cycle:at.cycle,
    from:at.atStop,to:at.nextStop,door:Object.freeze({x:at.doorX,y:at.doorY}),
    curb:Object.freeze({x:at.footX,y:at.footY}),sampledWorldMs:s.clock.worldMs,opensWorldMs,closesWorldMs,
    clockRevision:s.clock.revision,worldEpoch:s.epoch,worldVersion:s.version,geometryDigest:digest});
   issued.add(evidence);
   return evidence;
  }catch{return fail('door-unavailable')}
 }
 async function currentObservation(evidence){
  // Serialized/copied objects cannot become server-issued observations.
  if(!issued.has(evidence))return false;
  const next=await sampleDoor();
  return next.ok&&next.sampledWorldMs>=evidence.sampledWorldMs&&next.sampledWorldMs<evidence.closesWorldMs&&
   ['route','vehicleId','cycle','from','to','clockRevision','worldEpoch','worldVersion','geometryDigest']
    .every(k=>next[k]===evidence[k]);
 }
 return {sampleDoor,currentObservation};
}
