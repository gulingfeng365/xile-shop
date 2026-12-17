// Dormant read-only timetable proof. No HTTP, persistence, fares or motion.
// Source is the same checked physical route used by the map.
import {federalAvenueBus as spec} from '../../site/city2d-federal-bus.js';
import {compiledPhysicalBusAt} from '../../site/city2d-physical-bus.js';
export const federalServiceRate=50;
const stops=spec.stops.map(s=>s.name),vehicleId=spec.key+':vehicle',dwell=9000;
const finite=(...n)=>n.every(Number.isFinite);
const world=n=>Number.isSafeInteger(n)&&n>=0;
const label=s=>typeof s==='string'&&s.length>0&&s.length<=128;
const bad=code=>({ok:false,code});
const admissible=r=>r?.key===spec.key&&r.stations?.length===2&&r.stations.every((s,i)=>s.name===stops[i]&&
 finite(s.x,s.y,s.footX,s.footY,s.doorX,s.doorY)&&Math.hypot(s.footX-s.doorX,s.footY-s.doorY)<44)&&
 r.legs?.length===2&&r.legs.every(l=>Number.isFinite(l.travel)&&l.travel>0&&Array.isArray(l.poses)&&l.poses.length>1)&&
 Math.abs(r.cycleMs-(2*dwell+r.legs[0].travel+r.legs[1].travel))<1e-6;
const actorOk=a=>label(a?.uid)&&Number.isSafeInteger(a.generation)&&a.generation>0&&label(a.worldEpoch)&&a.restricted===false&&
 world(a.clock?.worldMs)&&typeof a.clock.paused==='boolean'&&a.clock.rate===(a.clock.paused?0:federalServiceRate);
const sameScope=(a,b)=>a.uid===b.uid&&a.generation===b.generation&&a.worldEpoch===b.worldEpoch;
const toWorld=phase=>Math.ceil(phase*federalServiceRate);

// The service ID uses the shared absolute clock, stable route and physical
// direction. Browser or server start time never anchors a new timetable.
export function federalServiceAt(route,worldMs,topologyVersion){
 if(!admissible(route)||!world(worldMs)||!label(topologyVersion))return null;
 const phase=worldMs/federalServiceRate;
 const bus=compiledPhysicalBusAt(phase,route);
 if(!bus)return null;
 const i=1-stops.indexOf(bus.nextStop);
 if(i<0||i>1||!Number.isSafeInteger(bus.cycle))return null;
 const base=bus.cycle*route.cycleMs,offset=i?dwell+route.legs[0].travel:0;
 // Read physical phase boundaries from the existing compile; rounding each
 // duration separately would accumulate a drift across real-world reloads.
 const openedWorldMs=toWorld(base+offset),departWorldMs=toWorld(base+offset+dwell),
  arrivalWorldMs=toWorld(i?(bus.cycle+1)*route.cycleMs:base+dwell+route.legs[0].travel);
 if(![openedWorldMs,departWorldMs,arrivalWorldMs].every(world)||
    departWorldMs<=openedWorldMs||arrivalWorldMs<=departWorldMs)return null;
 return {serviceId:spec.key+':'+topologyVersion+':'+bus.cycle+':'+i,vehicleId,routeKey:spec.key,
  topologyVersion,cycle:bus.cycle,from:stops[i],to:stops[1-i],openedWorldMs,departWorldMs,arrivalWorldMs,
  doors:bus.stopped&&worldMs>=openedWorldMs&&worldMs<departWorldMs,
  door:bus.stopped?{x:bus.doorX,y:bus.doorY}:null};
}

// The name readPlatformReceipt describes an injected *server motion owner*
// capability, not an endpoint or a position object. A presence coordinate,
// browser timestamp, screenshot or localStorage cannot stand in for it.
// Even a valid result only describes one real service, never grants a seat.
export async function verifyFederalPlatformService(actor,opaqueReceipt,{route,topologyVersion,readPlatformReceipt}={}){
 if(!actorOk(actor)||actor.clock.paused||!label(opaqueReceipt)||typeof readPlatformReceipt!=='function')
  return bad('authoritative-platform-required');
 const proof=await readPlatformReceipt({uid:actor.uid,receiptId:opaqueReceipt});
 if(!proof||!sameScope(actor,proof)||proof.receiptId!==opaqueReceipt||proof.topologyVersion!==topologyVersion||
    proof.kind!=='authoritative-platform-contact'||!world(proof.worldMs)||!world(proof.expiresWorldMs)||
    proof.worldMs>actor.clock.worldMs||proof.expiresWorldMs<actor.clock.worldMs)return bad('platform-receipt-invalid');
 const atReceipt=federalServiceAt(route,proof.worldMs,topologyVersion);
 const current=federalServiceAt(route,actor.clock.worldMs,topologyVersion);
 if(!atReceipt?.doors||!current?.doors||atReceipt.serviceId!==current.serviceId||
    proof.serviceId!==current.serviceId||proof.vehicleId!==vehicleId||proof.stop!==current.from)
  return bad('doors-not-open-for-receipt');
 return {ok:true,service:current};
}
