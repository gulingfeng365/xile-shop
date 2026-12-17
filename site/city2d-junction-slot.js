import {roadVehicleContact,stationaryRoadOverlap} from './city2d-traffic.js';

// Isolation-only single junction slot. The caller provides surveyed physical
// bus swept poses and same-epoch motion ticks. A slot never changes a signal.
const valid=b=>b&&[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&
 ['surface','underpass'].includes(b.level)&&b.halfLength>0&&b.halfWidth>0&&Math.abs(Math.hypot(b.c,b.s)-1)<.001;
const ident=s=>typeof s==='string'&&s.length>0;
export function isolatedJunctionSlot({node,protectedBodies,entry,exit}={}){
 if(!ident(node?.key)||node.signal!==true||![entry,exit].every(Number.isFinite)||entry<0||exit<=entry||
    !Array.isArray(protectedBodies)||protectedBodies.length<2||protectedBodies.length>160||
    protectedBodies.some(b=>!valid(b)))throw new TypeError('surveyed signal and full vehicle sweep required');
 const surface=protectedBodies[0].level;
 if(protectedBodies.some(b=>b.level!==surface))throw new TypeError('slot cannot span disconnected road levels');
 const contains=v=>valid(v)&&v.level===surface&&protectedBodies.some(b=>stationaryRoadOverlap(b,v));
 let phase='idle',actor=null,sequence=-1,scope=null,entered=false;
 return {
  contains,
  snapshot:()=>Object.freeze({phase,actor,node:node.key,entered}),
  reserve({vehicle,epoch,seq,stationaryOutside}={}){
   if(phase!=='idle'||!ident(epoch)||!ident(vehicle)||!Number.isSafeInteger(seq)||seq<=sequence||
      !valid(stationaryOutside)||stationaryOutside.route!==vehicle||stationaryOutside.level!==surface||
      contains(stationaryOutside))return false;
   scope=epoch;actor=vehicle;sequence=seq;phase='draining';entered=false;return true
  },
  admits({vehicle,epoch,seq,vehicles,ingressGreen}={}){
   if(phase!=='draining'||scope!==epoch||vehicle!==actor||!Number.isSafeInteger(seq)||seq<=sequence||
      !Array.isArray(vehicles)||vehicles.some(b=>!valid(b))||ingressGreen!==true||vehicles.some(contains))return false;
   sequence=seq;phase='admitted';return true
  },
  confirmEntry({vehicle,epoch,seq,beforeLine,afterLine,ingressGreen}={}){
   if(phase!=='admitted'||entered||scope!==epoch||vehicle!==actor||!Number.isSafeInteger(seq)||seq<=sequence||
      beforeLine!==true||afterLine!==false||ingressGreen!==true)return false;
   sequence=seq;entered=true;return true
  },
  ordinaryMaySpawn(v){return phase==='idle'||!contains(v)},
  ordinaryMayMove(from,to){
   if(phase==='idle')return true;
   if(!valid(from)||!valid(to))return false;
   if(from.level!==surface&&to.level!==surface)return true;
   if(from.level!==to.level)return false;
   // Traffic admitted before draining is allowed to clear; ordinary
   // signals, body contact and the existing traffic solver still apply.
   if(phase==='draining'&&contains(from))return true;
   return !contains(to)&&!roadVehicleContact(protectedBodies,from,to);
  },
  release({vehicle,epoch,seq,pathCursor,actual}={}){
   if(phase!=='admitted'||!entered||vehicle!==actor||epoch!==scope||!Number.isSafeInteger(seq)||seq<=sequence||
      !Number.isFinite(pathCursor)||pathCursor<exit||!valid(actual)||actual.route!==vehicle||
      actual.level!==surface||contains(actual))return false;
   sequence=seq;actor=scope=null;phase='idle';entered=false;return true
  }
 }
}
