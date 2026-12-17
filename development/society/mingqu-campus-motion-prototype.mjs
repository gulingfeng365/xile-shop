// Isolated scene projection only. No durable NPC pose, telemetry or write route.
import {blocker} from '../../site/city2d-geometry.js';
import {identity,locate} from '../../site/city2d-routine.js';
import {address} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';

export function campusInMotionPrototype(map,companies){
 const actor=identity('civic-269'),office=address(actor.city,actor.firm%12);
 const homeRoom='road-1094352278:1';
 let pose=null,hold=null,lastTime=-1;
 const report=(phase,point)=>({scope:'local-scene-only',phase,pose:point?{...point}:null});
 return {sample(worldMs){
  if(!Number.isSafeInteger(worldMs)||worldMs<lastTime)return report('out-of-order',pose);
  lastTime=worldMs;
  if(companies[actor.firm]?.crew?.[actor.slot]?.id!==actor.id)return report('identity-unavailable',null);
  // Once the previously visible path has stopped, a later timetable sample
  // cannot invent movement or entry. Resuming would need a real new path.
  if(hold)return report(hold,pose);
  const tile=map.at(office.i*width,originY(office.j));
  const door=tile?.stops?.[office.id];
  if(![door?.[0],door?.[1]].every(Number.isFinite))return report('door-unavailable',pose);
  if(blocker('street',door[0],door[1],map,true)){
   if(pose?.room==='street'){
    hold='blocked-in-motion';pose={...pose,walking:false};return report(hold,pose);
   }
   if(pose?.room===homeRoom)return report('blocked-before-leaving',pose);
   return report('blocked-position-unavailable',null);
  }
  const q=locate(map,actor,worldMs,companies,{},true);
  if(!q)return report('position-unavailable',null);
  pose={room:q.room,x:q.x,y:q.y,walking:q.speech.actuallyWalking===true};
  return report('observed',pose);
 }};
}
