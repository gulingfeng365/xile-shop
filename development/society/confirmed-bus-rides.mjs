import {apricotBusAt} from '../../site/city2d-physical-bus.js';
import {apricotBoardingState,resumableLine,stampApricotBoarding} from '../../site/city2d-bus-continuation.js';

const okName=s=>typeof s==='string'&&s.length>0&&s.length<=128;
const seatName=s=>typeof s==='string'&&/^[A-Za-z0-9:_-]{1,64}$/.test(s);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
export function officialBusMotion(clock){
 if(clock?.protocol!=='world63-dual-phase-v1'||!natural(clock.motionMs)||!natural(clock.revision)||
    !natural(clock.worldMs)||typeof clock.paused!=='boolean'||(clock.paused?clock.rate!==0:![1.5,50].includes(clock.rate)))return null;
 return clock.motionMs;
}
const fail=code=>({ok:false,code});
export const apricotResumptionSchema='apricot-north-bus:06:verified-loop:1';
async function geometryDigest(route){
 if(route?.key!==resumableLine||route.legs?.length!==2||route.stations?.length!==2)return null;
 const geometry=JSON.stringify([route.key,route.cycleMs,
  route.stations.map(p=>[p.name,p.footX,p.footY,p.doorX,p.doorY]),
  route.legs.map(l=>[l.travel,l.poses.map(p=>[p.x,p.y,p.angle,p.travel])])]);
 const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(geometry));
 return Array.from(new Uint8Array(h),n=>n.toString(16).padStart(2,'0')).join('');
}
export const readConfirmedRideGeometry=geometryDigest;
function admissible(a){
 return okName(a?.uid)&&natural(a.generation)&&a.generation>0&&okName(a.worldEpoch)&&
  officialBusMotion(a.clock)!==null&&!a.restricted
}
const leaseFrom=r=>({
 route:r.route_key,cycle:r.cycle,from:r.from_stop,to:r.to_stop,boardedPhase:r.boarded_motion_ms,
 arrivalPhase:r.arrival_phase,curb:{x:r.curb_x,y:r.curb_y}
});

// This shape is minted/stored by the private caller before asking for boarding.
// Current clocks, versions and cookies are deliberately not part of the intent.
const intentFields=['route','vehicleId','cycle','from','to','seatId'];
const validIntent=(q,route)=>q&&Object.keys(q).length===intentFields.length&&intentFields.every(k=>Object.hasOwn(q,k))&&
 q.route===route.key&&q.vehicleId===route.key&&natural(q.cycle)&&seatName(q.seatId)&&q.from!==q.to&&
 route.stations?.some(p=>p.name===q.from)&&route.stations?.some(p=>p.name===q.to);
const matchesIntent=(a,b)=>intentFields.every(k=>a[k]===b[k]);
async function committedReplay(db,actor,id,intent){
 const row=await db.prepare(`SELECT lease_id,cid,generation,world_epoch,route_key,vehicle_id,cycle,from_stop,to_stop,seat_id,delivered_world_ms
  FROM world63_confirmed_bus_rides WHERE boarding_receipt=? AND uid=?`).bind(id,actor.uid).first();
 if(!row)return null;
 if(row.cid!==actor.cid||row.generation!==actor.generation||row.world_epoch!==actor.worldEpoch)
  return fail('boarding-event-scope-mismatch');
 const saved={route:row.route_key,vehicleId:row.vehicle_id,cycle:row.cycle,from:row.from_stop,to:row.to_stop,seatId:row.seat_id};
 if(!matchesIntent(saved,intent))return fail('boarding-event-conflict');
 return {ok:true,leaseId:row.lease_id,replay:true,delivered:row.delivered_world_ms!==null};
}

// Trusted server record only: no HTTP handler calls this on a player's
// location, stop name, screenshot, browser timestamp or localStorage data.
export async function keepConfirmedApricotRide(db,actor,boardingReceiptId,{readVerifiedBoarding,route,intent}={}){
 if(!admissible(actor)||!okName(boardingReceiptId)||route?.key!==resumableLine)return fail('not-admitted');
 if(intent!==undefined){
  if(!okName(actor.cid)||!validIntent(intent,route))return fail('not-admitted');
  // Copy the checked intent before awaits; no per-attempt or in-page witness.
  intent=Object.freeze(Object.fromEntries(intentFields.map(k=>[k,intent[k]])));
  const existing=await committedReplay(db,actor,boardingReceiptId,intent);
  if(existing)return existing;
 }
 if(typeof readVerifiedBoarding!=='function')return fail('not-admitted');
 const proof=await readVerifiedBoarding(actor.uid,boardingReceiptId);
 if(proof?.uid!==actor.uid||(actor.cid!=null&&proof.cid!==actor.cid)||proof.receiptId!==boardingReceiptId||proof.generation!==actor.generation||
    proof.worldEpoch!==actor.worldEpoch||proof.topologyVersion!==apricotResumptionSchema||
    proof.admission!=='seated-at-verified-door'||proof.route!==resumableLine||
    proof.vehicleId!==resumableLine||!seatName(proof.seatId)||
    !natural(proof.boardedWorldMs)||proof.boardedWorldMs>actor.clock.worldMs||
    !natural(proof.boardedMotionMs)||proof.boardedMotionMs>officialBusMotion(actor.clock))return fail('boarding-unproved');
 if(intent&&!matchesIntent(intent,proof))return fail('boarding-event-conflict');
 const phase=proof.boardedMotionMs;
 const observed=apricotBusAt(phase,route);
 const stamp=stampApricotBoarding({phase,route,from:proof.from,to:proof.to,observed});
 if(!stamp||stamp.cycle!==proof.cycle)return fail('boarding-schedule-mismatch');
 const digest=await geometryDigest(route);
 if(!digest||proof.geometryDigest!==digest)return fail('boarding-geometry-unproved');
 const prior=()=>db.prepare(`SELECT lease_id FROM world63_confirmed_bus_rides WHERE boarding_receipt=? AND
   uid=? AND cid IS ? AND generation=? AND world_epoch=? AND boarded_world_ms=? AND boarded_motion_ms=? AND cycle=? AND from_stop=? AND to_stop=? AND geometry_digest=?
   AND vehicle_id=? AND seat_id=?`).bind(boardingReceiptId,actor.uid,actor.cid??null,actor.generation,actor.worldEpoch,proof.boardedWorldMs,proof.boardedMotionMs,
   stamp.cycle,stamp.from,stamp.to,digest,proof.vehicleId,proof.seatId).first();
 const previous=await prior();
 if(previous)return {ok:true,leaseId:previous.lease_id,replay:true};
 const at=apricotBusAt(officialBusMotion(actor.clock),route);
 if(actor.clock.paused||at?.stopped!==true||at.atStop!==stamp.from||at.cycle!==stamp.cycle)
  return fail('stale-boarding-window');
 const created=await db.prepare(`INSERT INTO world63_confirmed_bus_rides
  (lease_id,boarding_receipt,uid,cid,generation,world_epoch,topology_version,geometry_digest,route_key,vehicle_id,seat_id,cycle,from_stop,to_stop,
   boarded_world_ms,boarded_motion_ms,arrival_phase,curb_x,curb_y)
  SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?
 WHERE (? IS NULL OR EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?))
 ON CONFLICT DO NOTHING RETURNING lease_id`).bind(
   crypto.randomUUID(),boardingReceiptId,actor.uid,actor.cid??null,actor.generation,actor.worldEpoch,apricotResumptionSchema,
   digest,resumableLine,proof.vehicleId,proof.seatId,stamp.cycle,stamp.from,stamp.to,proof.boardedWorldMs,proof.boardedMotionMs,
   stamp.arrivalPhase,stamp.curb.x,stamp.curb.y,actor.expectedVersion??null,actor.expectedVersion??null).first();
 if(created)return {ok:true,leaseId:created.lease_id,replay:false};
 const concurrent=intent&&await committedReplay(db,actor,boardingReceiptId,intent);
 if(concurrent)return concurrent;
 const old=await prior();
 if(old)return {ok:true,leaseId:old.lease_id,replay:true};
 const held=await db.prepare(`SELECT 1 FROM world63_confirmed_bus_rides
  WHERE world_epoch=? AND vehicle_id=? AND cycle=? AND seat_id=? AND delivered_world_ms IS NULL`)
  .bind(actor.worldEpoch,proof.vehicleId,stamp.cycle,proof.seatId).first();
 return fail(held?'seat-already-held':'another-ride-active');
}

async function currentRide(db,actor){
 return db.prepare(`SELECT * FROM world63_confirmed_bus_rides WHERE uid=? AND cid IS ? AND generation=? AND world_epoch=? AND
  delivered_world_ms IS NULL AND topology_version=?`).bind(actor.uid,actor.cid??null,actor.generation,actor.worldEpoch,apricotResumptionSchema).first()
}
export async function describeConfirmedApricotRide(db,actor,{route,verifiedCurb}={}){
 if(!admissible(actor)||route?.key!==resumableLine||typeof verifiedCurb!=='function')return fail('not-admitted');
 const row=await currentRide(db,actor);
 if(!row)return {ok:true,state:'none'};
 if(row.geometry_digest!==await geometryDigest(route))return fail('stale-ride-geometry');
 const lease=leaseFrom(row);
 const snapshot=apricotBoardingState(lease,route,officialBusMotion(actor.clock));
 if(!snapshot)return fail('schedule-unavailable');
 if(snapshot.state==='arrived'&&!await verifiedCurb({x:row.curb_x,y:row.curb_y,stop:row.to_stop,actor,route}))
  return {ok:true,state:'arrival-blocked',route:resumableLine,stop:row.to_stop,paused:actor.clock.paused};
 return {ok:true,...snapshot,route:resumableLine,from:row.from_stop,to:row.to_stop,paused:actor.clock.paused,
  journeyId:row.lease_id,vehicleId:row.route_key,serviceCycle:row.cycle,motionApplied:false}
}

// Only a shared motion transaction may consume an arrival and move its own
// actor to the audited curb. A read alone is never a one-click teleport.
export async function settleConfirmedApricotArrival(db,actor,{route,verifiedCurb,fencedArrival}={}){
 if(!admissible(actor)||actor.clock.paused||typeof fencedArrival!=='function')return fail('arrival-authority-unavailable');
 const row=await currentRide(db,actor);
 if(!row)return fail('no-confirmed-ride');
 if(row.geometry_digest!==await geometryDigest(route))return fail('stale-ride-geometry');
 const state=apricotBoardingState(leaseFrom(row),route,officialBusMotion(actor.clock));
 if(state?.state!=='arrived'||typeof verifiedCurb!=='function'||
    !await verifiedCurb({x:row.curb_x,y:row.curb_y,stop:row.to_stop,actor,route}))
  return fail('arrival-not-verified');
 const stmt=db.prepare(`UPDATE world63_confirmed_bus_rides SET delivered_world_ms=?,delivered_motion_ms=? WHERE lease_id=? AND uid=? AND cid IS ? AND
  generation=? AND world_epoch=? AND delivered_world_ms IS NULL
  AND (? IS NULL OR EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)) RETURNING lease_id`).bind(
   actor.clock.worldMs,officialBusMotion(actor.clock),row.lease_id,actor.uid,actor.cid??null,actor.generation,actor.worldEpoch,actor.expectedVersion??null,actor.expectedVersion??null);
 const applied=await fencedArrival({actor,statement:stmt,expectedLease:row.lease_id,
  point:{...state.curb,room:'street'}});
 return applied?{ok:true,...state}:fail('arrival-concurrent-or-stale');
}
