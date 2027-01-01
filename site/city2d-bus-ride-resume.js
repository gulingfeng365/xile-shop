// Boarded-bus continuity across hide, freeze, and same-tab resume.
// This never grants a new seat or a fare; it only keeps an already accepted
// ride on the current traffic clock and alights at the planned destination.

const prefix='xile.world63.bus-ride.v1:';
const finite=n=>Number.isFinite(n);
const point=p=>p&&finite(p.x)&&finite(p.y);

// A frame can update the same accepted bus ~60 times per second. The
// only coalesced fields are clock cursors; every seat/route/proof/itinerary
// change still writes synchronously. The original shared page registers
// its visibility/pagehide flush AFTER these static module listeners.
export const boardedRideProgressCheckpointMs=250;
const progressCache=new WeakMap();
const lifecycleDocument=globalThis.document;
const lifecycleReady=typeof globalThis.addEventListener==='function'&&typeof lifecycleDocument?.addEventListener==='function';
let lifecycleEpoch=0;
if(lifecycleReady){
 const invalidate=()=>{lifecycleEpoch++};
 lifecycleDocument.addEventListener('visibilitychange',invalidate);
 globalThis.addEventListener('pagehide',invalidate);
 globalThis.addEventListener('pageshow',invalidate);
}
const monotonicNow=()=>globalThis.performance?.now();
function canUseCache(storage,payload){
 return lifecycleReady&&storage!==null&&(typeof storage==='object'||typeof storage==='function')&&
  finite(payload.lastPhase)&&finite(payload.wallAt);
}

export function boardedRideKeepsClock({silverRide}={}){
 return !!silverRide;
}

export function rideClockPhase({lastPhase,trafficPhase,confirmedPhase,wallBefore,wallAfter,slackMs=2000}={}){
 if(finite(confirmedPhase)&&(!finite(lastPhase)||confirmedPhase>=lastPhase-slackMs)){
  return finite(lastPhase)?Math.max(lastPhase,confirmedPhase):confirmedPhase;
 }
 let next=finite(trafficPhase)?trafficPhase:lastPhase;
 if(!finite(next))return finite(lastPhase)?lastPhase:null;
 if(finite(lastPhase)&&next<lastPhase)next=lastPhase;
 if(finite(lastPhase)&&finite(wallBefore)&&finite(wallAfter)&&wallAfter>=wallBefore){
  const cap=lastPhase+Math.max(0,wallAfter-wallBefore)+slackMs;
  if(next>cap)next=cap;
 }
 return next;
}

export function boardedArrivalPhase(ride){
 if(finite(ride?.arrivalPhase))return ride.arrivalPhase;
 if(finite(ride?.apricotStamp?.arrivalPhase))return ride.apricotStamp.arrivalPhase;
 return null;
}

export function boardedBusShouldAlight({ride,phase,proof,bus}={}){
 if(!ride||!finite(phase))return false;
 const arrival=boardedArrivalPhase(ride);
 if(finite(arrival)&&phase<arrival)return false;
 if(proof&&point(proof))return true;
 if(finite(arrival)&&phase>=arrival)return true;
 // Historical saves can lack an exact time. Only an actually stationary
 // vehicle of this route may substitute; retain the original run identity
 // whenever it was saved. Verified arrival evidence above is unaffected.
 return !!bus&&bus.route===ride.key&&bus.atStop===ride.to&&bus.stopped===true&&
  (ride.vehicleId==null||bus.vehicleId===ride.vehicleId)&&
  (ride.cycle==null||bus.cycle===ride.cycle);
}

export function boardedAlightPoint({ride,proof,destinationCurb,bus}={}){
 if(point(proof))return {x:proof.x,y:proof.y};
 if(point(destinationCurb))return {x:destinationCurb.x,y:destinationCurb.y};
 if(ride&&bus?.atStop===ride.to&&bus.route===ride.key&&bus.stopped&&finite(bus.footX)&&finite(bus.footY))
  return {x:bus.footX,y:bus.footY};
 return null;
}

export function boardedRidePose({ride,phase,bus,originCurb}={}){
 if(!ride||!finite(phase))return null;
 if(bus&&finite(bus.x)&&finite(bus.y))return {x:bus.x,y:bus.y,riding:true};
 return null;
}

// A valid passenger record may outlive a cancelled or replaced itinerary.
// A stale transfer must not redirect the rider after the current leg.
const named=v=>typeof v==='string'&&v.trim().length>0;
function validLeg(l){
 return named(l?.from)&&named(l.to)&&l.from!==l.to
}
function validRide(ride,scope){
 return typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope)&&validLeg(ride)&&named(ride.key)&&
  (ride.line?.route==null||ride.line.route===ride.key)&&
  (ride.vehicleId==null||named(ride.vehicleId))&&(ride.cycle==null||Number.isSafeInteger(ride.cycle))&&
  [ride.lastPhase,ride.wallAt,ride.arrivalPhase,ride.boardedPhase].every(v=>v==null||finite(v)&&v>=0)&&
  (ride.boardedPhase==null||ride.arrivalPhase==null||ride.arrivalPhase>ride.boardedPhase)
}
function savedItinerary(trip,ride,scope){
 // Match the queued journey limit and reject missing segments before
 // serialization. A discarded connection leaves the accepted seat intact.
 if(!trip||trip.scope!==scope||!point(trip.destination)||!Array.isArray(trip.legs)||
    trip.legs.length>192||!Number.isInteger(trip.index)||trip.index<0||trip.index>=trip.legs.length)return null;
 const leg=trip.legs[trip.index];
 if(leg?.line?.mode!=='公交'||leg.line.route!==ride.key||leg.from!==ride.from||leg.to!==ride.to)return null;
 for(const l of trip.legs){
  if(!validLeg(l)||!named(l.line?.route)||!['公交','地铁'].includes(l.line.mode))return null;
 }
 return {destination:trip.destination,legs:trip.legs,index:trip.index,
  partial:trip.partial===true,longEgress:trip.longEgress===true,scope};
}

export function persistBoardedRide(storage,scope,ride,autoTrip=null){
 if(!storage||!validRide(ride,scope)||
    (ride.scope!=null&&ride.scope!==scope))return false;
 const payload={
  version:1,scope,runAfterRide:ride.runAfterRide===true,key:ride.key,from:ride.from,to:ride.to,
  arrivalPhase:boardedArrivalPhase(ride),vehicleId:ride.vehicleId??null,cycle:ride.cycle??null,lastPhase:ride.lastPhase,wallAt:ride.wallAt,
  serviceRevision:ride.serviceRevision??null,...(ride.routeGroundProof?{routeGroundProof:ride.routeGroundProof}:{}),silverStop:!!ride.silverStop,
  boardedPhase:ride.boardedPhase??ride.apricotStamp?.boardedPhase??null,
  apricotStamp:ride.apricotStamp??null,line:ride.line??null,
  autoTrip:savedItinerary(autoTrip,ride,scope)
 };
 try{
  if(!canUseCache(storage,payload)){
   storage.setItem(prefix+scope,JSON.stringify(payload));progressCache.delete(storage);return true
  }
  const {lastPhase,wallAt,...stable}=payload,signature=JSON.stringify(stable),now=monotonicNow(),old=progressCache.get(storage);
  const same=old?.scope===scope&&old.signature===signature;
  // A same accepted seat's progress cannot rewind between writes. A new
  // legitimate route, generation, vehicle, proof or itinerary always writes.
  if(same&&lastPhase<old.seenPhase)return false;
  if(same&&old.epoch===lifecycleEpoch&&!lifecycleDocument.hidden&&
     finite(now)&&finite(old.writtenAt)&&now>=old.writtenAt&&now-old.writtenAt<boardedRideProgressCheckpointMs&&
     wallAt>=old.seenWall&&wallAt-old.writtenWall<boardedRideProgressCheckpointMs){
   old.seenPhase=lastPhase;old.seenWall=wallAt;return true
  }
  storage.setItem(prefix+scope,JSON.stringify(payload));
  progressCache.set(storage,{scope,signature,epoch:lifecycleEpoch,writtenAt:now,writtenWall:wallAt,seenPhase:lastPhase,seenWall:wallAt});
  return true
 }catch{return false}
}

export function readBoardedRide(storage,scope){
 if(!storage||typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope))return null;
 try{
  const value=JSON.parse(storage.getItem(prefix+scope));
  if(value?.version!==1||value.scope!==scope||!validRide(value,scope))return null;
  value.autoTrip=savedItinerary(value.autoTrip,value,scope);
  return value;
 }catch{return null}
}

export function clearBoardedRide(storage,scope){
 if(!storage||typeof scope!=='string')return false;
 try{
  const old=progressCache.get(storage);
  if(old?.scope===scope)progressCache.delete(storage);
  storage.removeItem(prefix+scope);return true
 }catch{return false}
}

export function restoreBoardedRide(saved,scope){
 if(!saved||saved.scope!==scope||!validRide(saved,scope))return null;
 return {
  runAfterRide:saved.runAfterRide===true,key:saved.key,from:saved.from,to:saved.to,line:saved.line??{label:saved.key,route:saved.key},
  arrivalPhase:saved.arrivalPhase,serviceRevision:saved.serviceRevision,vehicleId:saved.vehicleId??null,cycle:saved.cycle??null,
  // The page-local counter is not reusable evidence across document loads.
  ...(typeof saved.key==='string'&&saved.key.startsWith('ct329/')?{routeGroundNeedsProof:true}:{}),
  ...(saved.routeGroundProof?{routeGroundProof:saved.routeGroundProof}:{}),
  apricotStamp:saved.apricotStamp,scope,lastPhase:saved.lastPhase,wallAt:saved.wallAt??Date.now(),boardedPhase:saved.boardedPhase??null,
  ...(saved.silverStop?{silverStop:true}:{})
 };
}
