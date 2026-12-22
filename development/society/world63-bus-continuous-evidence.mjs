// Server-consumer shape aligned with registered parking observations. Only a
// private shared movement provider could satisfy it; no provider is deployed.
import {apricotBusAt} from '../../site/city2d-physical-bus.js';
import {metro2Link,metro2Sample} from '../../site/city2d-corridors.js';
import {readConfirmedRideGeometry,apricotResumptionSchema,officialBusMotion} from './confirmed-bus-rides.mjs';
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const text=s=>typeof s==='string'&&/^[a-zA-Z0-9:_-]{1,128}$/.test(s);
export async function consumeApricotBoardObservation(actor,eventId,{observeBoarding,route,verifiedCurb}={}){
 if(!text(eventId)||typeof observeBoarding!=='function'||typeof verifiedCurb!=='function')return null;
 const who=Object.freeze({uid:actor.uid,cid:actor.cid,generation:actor.generation}),
  context=Object.freeze({eventId,op:'board',actor:who,epoch:actor.epoch,
   clockRevision:actor.clock.revision,expectedVersion:actor.expectedVersion});
 const current=officialBusMotion(actor.clock);
 if(current===null)return null;
 const obs=await observeBoarding(context,actor),m=obs?.motion,f=m?.foot,s=m?.seat;
 if(obs?.source!=='world63-committed-motion'||obs.eventId!==eventId||obs.op!=='board'||
    obs.actor?.uid!==who.uid||obs.actor.cid!==who.cid||obs.actor.generation!==who.generation||
    obs.epoch?.id!==actor.epoch.id||obs.epoch.at!==actor.epoch.at||
    obs.clockRevision!==context.clockRevision||obs.expectedVersion!==context.expectedVersion||
    !text(m?.walkReceipt)||!text(m?.seatReceipt)||m.walkReceipt===m.seatReceipt||!text(m.movementStream)||
    f?.mode!=='foot'||f.room!=='street'||s?.mode!=='bus-seat'||!text(s.seatId)||
    !natural(f.sequence)||!natural(s.sequence)||s.sequence!==f.sequence+1||
    !natural(f.worldMs)||!natural(s.worldMs)||s.worldMs<f.worldMs||s.worldMs-f.worldMs>100000||
    s.worldMs>actor.clock.worldMs||!natural(f.motionMs)||!natural(s.motionMs)||
    s.motionMs<f.motionMs||s.motionMs-f.motionMs>2000||s.motionMs>current||!Number.isFinite(f.x)||!Number.isFinite(f.y))return null;
 const bus=apricotBusAt(s.motionMs,route);
 if(!bus?.stopped||![bus.doorX,bus.doorY].every(Number.isFinite)||bus.route!==s.route||bus.route!==s.vehicleId||bus.cycle!==s.cycle||bus.atStop!==s.from||
    bus.nextStop!==s.to||Math.hypot(f.x-bus.doorX,f.y-bus.doorY)>=44||
    !await verifiedCurb({x:f.x,y:f.y,stop:s.from,actor,route}))return null;
 const geometryDigest=await readConfirmedRideGeometry(route);
 if(!geometryDigest||m.geometryDigest!==geometryDigest)return null;
 return {uid:who.uid,cid:who.cid,generation:who.generation,worldEpoch:actor.worldEpoch,
  receiptId:eventId,admission:'seated-at-verified-door',route:s.route,vehicleId:s.vehicleId,seatId:s.seatId,
  cycle:s.cycle,from:s.from,to:s.to,boardedWorldMs:s.worldMs,boardedMotionMs:s.motionMs,geometryDigest,footReceipt:m.boundFoot===true?m.walkReceipt:null,topologyVersion:apricotResumptionSchema};
}

// Existing Metro 2 on-board state -> arrival boundary. Reusable only after a
// trip exists: neither this check nor metro2Action's room report proves boarding
// for Apricot, actual cross-mode connections, or a right to collect a fare.
export function existingMetro2Arrival(person,{worldMs}={}){
 const j=person?.metro2Journey;
 if(!j||!natural(worldMs)||j.generation!==(person.generation??0)||
    !natural(j.depart)||!natural(j.until)||j.depart<1||!metro2Link(j.from,j.to))return null;
 const service=metro2Sample(j.depart-1);
 if(!service||service.id!==j.id||service.depart!==j.depart||service.until!==j.until||
    service.from!==j.from||service.to!==j.to)return null;
 return {serviceId:j.id,to:j.to,arrivalWorldMs:j.until,ready:worldMs>=j.until};
}
