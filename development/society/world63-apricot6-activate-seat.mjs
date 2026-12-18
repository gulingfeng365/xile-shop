// Dedicated free pilot, server-only. No HTTP request reads a receipt ID.
// Only the authenticated movement owner may call after the same station-right-
// door receipt has been issued from its true foot cursor. Keep unmounted
// until those authoritative producers and terminal movement exist.
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
import {apricotBusAt} from '../../site/city2d-physical-bus.js';
import {resumableLine,stampApricotBoarding} from '../../site/city2d-bus-continuation.js';

const id=s=>typeof s==='string'&&!!s&&s.trim()===s&&s.length<=128;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const nope=code=>({ok:false,code});
const authWorld=`(SELECT CASE WHEN command='initial-national-world' THEN request_id||':'||world_ms END
 FROM society_receipts WHERE actor='' AND delta=0 AND (
 (request_id='national-initial-world.formal.v1' AND version=1) OR
 (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1)`;
const identity=`w.singleton=1 AND w.version>0 AND json_extract(w.body,'$.format')=2 AND
 e.kind='people' AND e.entity_id=?1 AND e.revision<=w.version AND
 json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=?2 AND
 json_type(e.body,'$.generation')='integer' AND json_extract(e.body,'$.generation')=?3 AND
 ${authWorld}=?4 AND
 COALESCE(json_type(e.body,'$.incident'),'null')='null' AND
 COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(e.body,'$.deceased'),0)=0 AND
 COALESCE(json_extract(e.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')`;
const footOnly=`COALESCE(json_type(e.body,'$.ride'),'null')='null' AND COALESCE(json_type(e.body,'$.tram'),'null')='null' AND
 COALESCE(json_type(e.body,'$.flight'),'null')='null' AND COALESCE(json_type(e.body,'$.railJourney'),'null')='null' AND
 COALESCE(json_type(e.body,'$.metro2Journey'),'null')='null' AND COALESCE(json_type(e.body,'$.busJourney'),'null')='null'`;
const source=`r.receipt_id=?5 AND r.uid=?1 AND r.cid=?2 AND r.generation=?3 AND r.world_epoch=?4 AND
 r.topology_version=?6 AND r.route_key=?7 AND r.vehicle_id=?7 AND r.clock_epoch=?8 AND
 r.boarded_motion_ms<=?9 AND r.arrival_motion_ms>?9 AND r.boarded_world_ms<=?10 AND r.fare=0`;
const joins=`FROM world63_apricot6_boarding_receipts r JOIN society_world w ON w.singleton=1
 JOIN society_entities e ON e.kind='people' AND e.entity_id=r.uid`;
const granted=(s,replay)=>({ok:true,replay,receiptId:s.receipt_id,assignedMotionMs:s.assigned_motion_ms});

export async function activateApricot6Seat(db,actor,boardingReceiptId,{freePilotApproved=false,route,topologyVersion}={}){
 if(!db?.prepare||freePilotApproved!==true||route?.key!==resumableLine||!id(topologyVersion))
  return nope('pilot-not-open');
 if(!id(actor?.uid)||!id(actor.cid)||!nat(actor.generation)||actor.generation===0||!id(actor.worldEpoch)||
  actor.restricted!==false||!id(boardingReceiptId))return nope('not-admitted');
 let clock;
 try{clock=admittedWorldClock(actor.clock,{dual:true})}catch{return nope('clock-unavailable')}
 if(clock.protocol!==dualPhaseV1)return nope('clock-unavailable');
 const args=[actor.uid,actor.cid,actor.generation,actor.worldEpoch,boardingReceiptId,topologyVersion,
  resumableLine,clock.protocol,clock.motionMs,clock.worldMs];
 const r=await db.prepare(`SELECT r.* ${joins} WHERE ${identity} AND ${source} AND r.clock_revision<=?11`)
  .bind(...args,clock.revision).first();
 if(!r||!nat(r.boarded_motion_ms)||!nat(r.boarded_world_ms)||!nat(r.clock_revision)||!nat(r.foot_revision)||r.vehicle_id!==resumableLine)
  return nope('no-current-boarding-receipt');
 const boarded=apricotBusAt(r.boarded_motion_ms,route),bus=apricotBusAt(clock.motionMs,route);
 const stamp=boarded&&stampApricotBoarding({phase:r.boarded_motion_ms,route,from:r.from_stop,to:r.to_stop,observed:boarded});
 if(!stamp||stamp.cycle!==r.cycle||stamp.arrivalPhase!==r.arrival_motion_ms||
  !bus||bus.route!==r.vehicle_id||bus.cycle!==stamp.cycle||bus.nextStop!==stamp.to||
  (bus.stopped&&bus.atStop!==stamp.from))return nope('service-changed-or-arrived');
 const active=()=>db.prepare(`SELECT s.receipt_id,s.assigned_motion_ms ${joins}
  JOIN world63_apricot6_active_seats s ON s.receipt_id=r.receipt_id AND s.uid=r.uid AND s.cid=r.cid AND
   s.generation=r.generation AND s.world_epoch=r.world_epoch AND s.topology_version=r.topology_version AND
   s.vehicle_id=r.vehicle_id AND s.service_cycle=r.cycle
  WHERE ${identity} AND ${source} AND r.clock_revision<=?11 AND s.revoked_motion_ms IS NULL AND
   s.assigned_motion_ms>=r.boarded_motion_ms AND s.assigned_motion_ms<=?9`)
  .bind(...args,clock.revision).first();
 const old=await active();
 if(old)return granted(old,true);
 // Replays may read a still-active seat, but a missing seat must not be
 // manufactured later after departure (even in the same service cycle).
 if(clock.paused||!bus.stopped||bus.atStop!==stamp.from||r.clock_revision!==clock.revision||
  clock.motionMs-r.boarded_motion_ms>500)return nope('boarding-window-ended');
 const inserted=await db.prepare(`INSERT INTO world63_apricot6_active_seats(
  receipt_id,uid,cid,generation,world_epoch,topology_version,service_cycle,vehicle_id,assigned_motion_ms)
  SELECT r.receipt_id,r.uid,r.cid,r.generation,r.world_epoch,r.topology_version,r.cycle,r.vehicle_id,?9
  ${joins} JOIN world63_apricot6_boarding_feet p ON p.proof_id=r.proof_id AND p.uid=r.uid AND p.cid=r.cid AND
   p.generation=r.generation AND p.world_epoch=r.world_epoch AND p.topology_version=r.topology_version AND
   p.clock_revision=r.clock_revision AND p.foot_revision=r.foot_revision AND
   p.motion_ms=r.boarded_motion_ms AND p.world_ms=r.boarded_world_ms
  WHERE ${identity} AND ${footOnly} AND ${source} AND r.clock_revision=?11 AND r.cycle=?12 AND
   r.from_stop=?13 AND r.to_stop=?14 AND r.arrival_motion_ms=?15 AND r.boarded_motion_ms=?16 AND
   r.boarded_world_ms=?17 AND p.room='street' AND p.locomotion='foot'
  ON CONFLICT DO NOTHING RETURNING receipt_id,assigned_motion_ms`)
  .bind(...args,clock.revision,stamp.cycle,stamp.from,stamp.to,stamp.arrivalPhase,r.boarded_motion_ms,r.boarded_world_ms,r.foot_revision).first();
 if(inserted)return granted(inserted,false);
 const replay=await active();
 return replay?granted(replay,true):nope('no-original-seat-or-authority-changed');
}
