import {apricotBusAt} from '../../site/city2d-physical-bus.js';
import {apricotBoardingState,resumableLine,stampApricotBoarding} from '../../site/city2d-bus-continuation.js';

const okName=s=>typeof s==='string'&&s.length>0&&s.length<=128;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const fail=code=>({ok:false,code});
export const apricotResumptionSchema='apricot-north-bus:06:verified-loop:1';
function admissible(a){
 return okName(a?.uid)&&natural(a.generation)&&a.generation>0&&okName(a.worldEpoch)&&
  natural(a.clock?.worldMs)&&typeof a.clock.paused==='boolean'&&!a.restricted
}
const leaseFrom=r=>({
 route:r.route_key,cycle:r.cycle,from:r.from_stop,to:r.to_stop,boardedPhase:r.boarded_world_ms/50,
 arrivalPhase:r.arrival_phase,curb:{x:r.curb_x,y:r.curb_y}
});

// Trusted server record only: no HTTP handler calls this on a player's
// location, stop name, screenshot, browser timestamp or localStorage data.
export async function keepConfirmedApricotRide(db,actor,boardingReceiptId,{readVerifiedBoarding,route}={}){
 if(!admissible(actor)||!okName(boardingReceiptId)||typeof readVerifiedBoarding!=='function'||
   route?.key!==resumableLine)return fail('not-admitted');
 const proof=await readVerifiedBoarding(actor.uid,boardingReceiptId);
 if(proof?.uid!==actor.uid||proof.receiptId!==boardingReceiptId||proof.generation!==actor.generation||
    proof.worldEpoch!==actor.worldEpoch||proof.topologyVersion!==apricotResumptionSchema||
    proof.admission!=='seated-at-verified-door'||proof.route!==resumableLine||
    !natural(proof.boardedWorldMs)||proof.boardedWorldMs>actor.clock.worldMs)return fail('boarding-unproved');
 const phase=proof.boardedWorldMs/50;
 const observed=apricotBusAt(phase,route);
 const stamp=stampApricotBoarding({phase,route,from:proof.from,to:proof.to,observed});
 if(!stamp||stamp.cycle!==proof.cycle)return fail('boarding-schedule-mismatch');
 const created=await db.prepare(`INSERT INTO world63_confirmed_bus_rides
  (lease_id,boarding_receipt,uid,generation,world_epoch,topology_version,route_key,cycle,from_stop,to_stop,
   boarded_world_ms,arrival_phase,curb_x,curb_y)
  VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING lease_id`).bind(
   crypto.randomUUID(),boardingReceiptId,actor.uid,actor.generation,actor.worldEpoch,apricotResumptionSchema,
   resumableLine,stamp.cycle,stamp.from,stamp.to,proof.boardedWorldMs,stamp.arrivalPhase,stamp.curb.x,stamp.curb.y
  ).first();
 if(created)return {ok:true,leaseId:created.lease_id,replay:false};
 const old=await db.prepare(`SELECT lease_id FROM world63_confirmed_bus_rides WHERE boarding_receipt=? AND
   uid=? AND generation=? AND world_epoch=? AND boarded_world_ms=? AND cycle=? AND from_stop=? AND to_stop=?`)
  .bind(boardingReceiptId,actor.uid,actor.generation,actor.worldEpoch,proof.boardedWorldMs,
   stamp.cycle,stamp.from,stamp.to).first();
 return old?{ok:true,leaseId:old.lease_id,replay:true}:fail('another-ride-active');
}

async function currentRide(db,actor){
 return db.prepare(`SELECT * FROM world63_confirmed_bus_rides WHERE uid=? AND generation=? AND world_epoch=? AND
  delivered_world_ms IS NULL AND topology_version=?`).bind(actor.uid,actor.generation,actor.worldEpoch,apricotResumptionSchema).first()
}
export async function describeConfirmedApricotRide(db,actor,{route,verifiedCurb}={}){
 if(!admissible(actor)||route?.key!==resumableLine||typeof verifiedCurb!=='function')return fail('not-admitted');
 const row=await currentRide(db,actor);
 if(!row)return {ok:true,state:'none'};
 const lease=leaseFrom(row);
 const snapshot=apricotBoardingState(lease,route,actor.clock.worldMs/50);
 if(!snapshot)return fail('schedule-unavailable');
 if(snapshot.state==='arrived'&&!await verifiedCurb({x:row.curb_x,y:row.curb_y,stop:row.to_stop,actor,route}))
  return {ok:true,state:'arrival-blocked',route:resumableLine,stop:row.to_stop,paused:actor.clock.paused};
 return {ok:true,...snapshot,route:resumableLine,from:row.from_stop,to:row.to_stop,paused:actor.clock.paused}
}

// Only a shared motion transaction may consume an arrival and move its own
// actor to the audited curb. A read alone is never a one-click teleport.
export async function settleConfirmedApricotArrival(db,actor,{route,verifiedCurb,fencedArrival}={}){
 if(!admissible(actor)||actor.clock.paused||typeof fencedArrival!=='function')return fail('arrival-authority-unavailable');
 const row=await currentRide(db,actor);
 if(!row)return fail('no-confirmed-ride');
 const state=apricotBoardingState(leaseFrom(row),route,actor.clock.worldMs/50);
 if(state?.state!=='arrived'||typeof verifiedCurb!=='function'||
    !await verifiedCurb({x:row.curb_x,y:row.curb_y,stop:row.to_stop,actor,route}))
  return fail('arrival-not-verified');
 const stmt=db.prepare(`UPDATE world63_confirmed_bus_rides SET delivered_world_ms=? WHERE lease_id=? AND uid=? AND
  generation=? AND world_epoch=? AND delivered_world_ms IS NULL RETURNING lease_id`).bind(
   actor.clock.worldMs,row.lease_id,actor.uid,actor.generation,actor.worldEpoch);
 const applied=await fencedArrival({actor,statement:stmt,expectedLease:row.lease_id,
  point:{...state.curb,room:'street'}});
 return applied?{ok:true,...state}:fail('arrival-concurrent-or-stale');
}
