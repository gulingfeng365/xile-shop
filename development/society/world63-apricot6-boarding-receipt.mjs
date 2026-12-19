import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
import {apricotBusAt} from '../../site/city2d-physical-bus.js';
import {resumableLine,stampApricotBoarding} from '../../site/city2d-bus-continuation.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {visibleStreetBusBoarding} from '../../site/city2d-traffic.js';
import {blocker} from '../../site/city2d-geometry.js';

const id=s=>typeof s==='string'&&!!s&&s.trim()===s&&s.length<=128;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const bad=code=>({ok:false,code});
// Current-world identity fence. Same exact deployed epoch receipt format as
// readWorld63Epoch. As with R134, a newer receipt supersedes the older one.
const epoch=`(SELECT CASE WHEN command='initial-national-world' THEN request_id||':'||world_ms END
 FROM society_receipts WHERE actor='' AND delta=0 AND (
 (request_id='national-initial-world.formal.v1' AND version=1) OR
 (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1)`;
const current=`w.singleton=1 AND w.version>0 AND json_extract(w.body,'$.format')=2 AND
 e.kind='people' AND e.revision<=w.version AND e.entity_id=?1 AND
 json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=?2 AND
 json_type(e.body,'$.generation')='integer' AND json_extract(e.body,'$.generation')=?3 AND
 ${epoch}=?4`;
const eligible=`COALESCE(json_type(e.body,'$.incident'),'null')='null' AND
 COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased' AND
 COALESCE(json_extract(e.body,'$.deceased'),0)=0 AND
 COALESCE(json_extract(e.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence') AND
 COALESCE(json_type(e.body,'$.ride'),'null')='null' AND COALESCE(json_type(e.body,'$.tram'),'null')='null' AND
 COALESCE(json_type(e.body,'$.flight'),'null')='null' AND COALESCE(json_type(e.body,'$.railJourney'),'null')='null' AND
 COALESCE(json_type(e.body,'$.metro2Journey'),'null')='null' AND COALESCE(json_type(e.body,'$.busJourney'),'null')='null'`;
const present=(row,replay,atomic)=>({ok:true,receiptId:row.receipt_id,replay,...(atomic?{originalSeat:true}:{}),clockEpoch:row.clock_epoch,
 boardedWorldMs:row.boarded_world_ms,boardedMotionMs:row.boarded_motion_ms,
 route:row.route_key,vehicleId:row.vehicle_id,cycle:row.cycle,from:row.from_stop,to:row.to_stop,
 arrivalMotionMs:row.arrival_motion_ms,fare:0});
const footprintOK=(f,p)=>f&&f.uid===p.uid&&f.cid===p.cid&&f.generation===p.generation&&
 f.footRevision===p.foot_revision&&f.topologyVersion===p.topology_version&&Array.isArray(f.bodies);

// Server-only. Actor is resolved from the authenticated session/current role;
// the request can carry at most an opaque proof selector. Server config/profile
// supplies the trusted free-policy and compiled route. Never mount this in
// R134 without its own authoritative live platform/foot producer. The read
// callback is a primary motion-owner capability, not a JSON request payload.
// Separate first-receipt function is retained only to isolate the older
// contract in tests. A future production wire must use the paired writer.
export const issueApricot6Boarding=(db,actor,proofId,options)=>issue(db,actor,proofId,options,false);
export async function completeApricot6Boarding(db,actor,proofId,options){
 try{return await issue(db,actor,proofId,options,true)}
 catch{return bad('boarding-transaction-failed')}
}

// Development-only entry: requires the consuming same-DB platform-observation trigger.
export async function completeApricot6BoardingWithSceneFence(db,actor,proofId,options){
 if(options?.isolation!=='fixture-only')return bad('pilot-not-open');
 try{return await issue(db,actor,proofId,{...options,requireMotionHandoff:true},true,true)}
 catch{return bad('boarding-transaction-failed')}
}
async function issue(db,actor,proofId,{freePilotApproved=false,route,topologyVersion,
 world,readAuthoritativePlatformFrame,requireMotionHandoff=false}={},atomic,sceneFence=false){
 const handoff=atomic&&requireMotionHandoff===true;
 if(!db?.prepare||freePilotApproved!==true||route?.key!==resumableLine||!id(topologyVersion))
  return bad('pilot-not-open');
 if(!id(actor?.uid)||!id(actor.cid)||!nat(actor.generation)||actor.generation===0||
  !id(actor.worldEpoch)||!id(proofId)||actor.restricted!==false)return bad('not-admitted');
 let clock;
 try{clock=admittedWorldClock(actor.clock,{dual:true})}catch{return bad('clock-unavailable')}
 if(clock.paused||clock.protocol!==dualPhaseV1)return bad('clock-unavailable');
 const bind=[actor.uid,actor.cid,actor.generation,actor.worldEpoch];
 const ownActiveSeat=atomic?` AND r.atomic_seat_id=r.receipt_id AND r.arrival_motion_ms>?8
  AND EXISTS(SELECT 1 FROM world63_apricot6_active_seats s WHERE s.receipt_id=r.receipt_id AND
   s.uid=r.uid AND s.cid=r.cid AND s.generation=r.generation AND s.world_epoch=r.world_epoch AND
   s.topology_version=r.topology_version AND s.service_cycle=r.cycle AND s.vehicle_id=r.vehicle_id AND
   s.assigned_motion_ms=r.boarded_motion_ms AND s.revoked_motion_ms IS NULL)${handoff?' AND r.handoff_receipt_id=r.receipt_id':''}${sceneFence?' AND r.platform_consumption_id=r.receipt_id':''}`:'';
 const recorded=()=>db.prepare(`SELECT r.* FROM world63_apricot6_boarding_receipts r
  JOIN society_world w ON w.singleton=1 JOIN society_entities e ON e.entity_id=r.uid AND e.kind='people'
  WHERE ${current} AND r.uid=?1 AND r.cid=?2 AND r.generation=?3 AND r.world_epoch=?4
   AND r.proof_id=?5 AND r.topology_version=?6 AND r.clock_epoch=?7
   AND r.boarded_motion_ms<=?8 AND r.boarded_world_ms<=?9 AND r.clock_revision<=?10${ownActiveSeat}`)
  .bind(...bind,proofId,topologyVersion,clock.protocol,clock.motionMs,clock.worldMs,clock.revision).first();
 const old=await recorded();
 if(old)return present(old,true,atomic);
 if(!world?.at||typeof readAuthoritativePlatformFrame!=='function')return bad('platform-authority-unavailable');
 const p=await db.prepare(`SELECT p.* FROM world63_apricot6_boarding_feet p
  JOIN society_world w ON w.singleton=1 JOIN society_entities e ON e.entity_id=p.uid AND e.kind='people'
  WHERE ${current} AND ${eligible} AND p.uid=?1 AND p.cid=?2 AND p.generation=?3 AND p.world_epoch=?4
   AND p.proof_id=?5 AND p.topology_version=?6 AND p.clock_revision=?7 AND p.locomotion='foot' AND p.room='street'`)
  .bind(...bind,proofId,topologyVersion,clock.revision).first();
 if(!p||!nat(p.motion_ms)||clock.motionMs<p.motion_ms||clock.motionMs-p.motion_ms>500||
  !nat(p.world_ms)||clock.worldMs<p.world_ms||![p.x,p.y].every(Number.isSafeInteger))
  return bad('platform-proof-unavailable');
 const observed=apricotBusAt(p.motion_ms,route),currentBus=apricotBusAt(clock.motionMs,route);
 const stamp=observed&&stampApricotBoarding({phase:p.motion_ms,route,from:observed.atStop,to:observed.nextStop,observed});
 if(!stamp||!currentBus?.stopped||currentBus.cycle!==stamp.cycle||currentBus.atStop!==stamp.from||currentBus.nextStop!==stamp.to)
  return bad('same-bus-not-docked');
 const door=streetBusAccess(observed,'公交');
 if(!door||door.side!==1||Math.hypot(p.x-door.curbX,p.y-door.curbY)>=29)
  return bad('wrong-platform-door');
 const frame=await readAuthoritativePlatformFrame({uid:actor.uid,cid:actor.cid,generation:actor.generation,
  worldEpoch:actor.worldEpoch,proof:proofId,footRevision:p.foot_revision,topologyVersion,cycle:stamp.cycle,stop:stamp.from});
 if(!footprintOK(frame,p)||frame.worldEpoch!==actor.worldEpoch||frame.cycle!==stamp.cycle||frame.stop!==stamp.from||
    frame.clockRevision!==clock.revision||frame.motionMs!==clock.motionMs)
  return bad('platform-authority-unavailable');
 if(handoff&&(!nat(frame.controlRevision)||frame.controlRevision>=Number.MAX_SAFE_INTEGER||
   !nat(frame.blockerRevision)||frame.worldMs!==clock.worldMs||p.foot_revision>=Number.MAX_SAFE_INTEGER))
  return bad('motion-handoff-unavailable');
 if(sceneFence&&(!nat(frame.observationRevision)||frame.frameRevision!==p.foot_revision||
  !nat(frame.groundRevision)||clock.motionMs!==p.motion_ms||clock.worldMs!==p.world_ms))
  return bad('platform-observation-unavailable');
 if(!visibleStreetBusBoarding(observed,observed,p.x,p.y,{
  walkable:(x,y)=>!blocker('street',x,y,world,true),bodies:frame.bodies
 }))return bad('boarding-path-blocked');
 // One statement is both the durable event and the consumed unique proof.
 // Fence the exact cursor and current role again after asynchronous geometry
 // and the platform owner; no prior SELECT is treated as a write grant.
 const newReceiptId=crypto.randomUUID();
 const write=db.prepare(`INSERT INTO world63_apricot6_boarding_receipts(
  receipt_id,proof_id,uid,cid,generation,world_epoch,topology_version,clock_epoch,clock_revision,
  route_key,vehicle_id,cycle,from_stop,to_stop,boarded_world_ms,boarded_motion_ms,foot_revision,arrival_motion_ms,fare${atomic?',atomic_seat_id':''}${handoff?',handoff_receipt_id,observed_control_revision,observed_blocker_revision,observed_motion_ms,observed_world_ms':''}${sceneFence?',platform_consumption_id,observation_revision,observed_ground_revision,observed_foot_x,observed_foot_y':''})
  SELECT ?11,p.proof_id,p.uid,p.cid,p.generation,p.world_epoch,p.topology_version,?12,p.clock_revision,
   ?13,?13,?14,?15,?16,p.world_ms,p.motion_ms,p.foot_revision,?17,0${atomic?',?11':''}${handoff?',?11,?21,?22,?20,?23':''}${sceneFence?',?11,?24,?25,p.x,p.y':''}
  FROM world63_apricot6_boarding_feet p
  JOIN society_world w ON w.singleton=1 JOIN society_entities e ON e.entity_id=p.uid AND e.kind='people'
  WHERE ${current} AND ${eligible} AND p.uid=?1 AND p.cid=?2 AND p.generation=?3 AND p.world_epoch=?4
   AND p.proof_id=?5 AND p.topology_version=?6 AND p.clock_revision=?7 AND p.foot_revision=?8
   AND p.world_ms=?9 AND p.motion_ms=?10 AND p.room='street' AND p.locomotion='foot'
   AND p.x=?18 AND p.y=?19 ${handoff?`
   AND (SELECT foreign_keys FROM pragma_foreign_keys)=1 AND EXISTS (
    SELECT 1 FROM world63_apricot6_motion_control c WHERE
     c.uid=p.uid AND c.cid=p.cid AND c.generation=p.generation AND c.world_epoch=p.world_epoch
     AND c.topology_version=p.topology_version AND c.locomotion='street-foot' AND c.receipt_id IS NULL
     AND c.frame_revision=p.foot_revision AND c.clock_revision=p.clock_revision
     AND c.control_revision=?21 AND c.blocker_revision=?22 AND c.motion_ms=?20 AND c.world_ms=?23)
   `:''}AND NOT EXISTS (
    SELECT 1 FROM world63_apricot6_boarding_receipts r WHERE r.uid=p.uid AND r.cid=p.cid AND
     r.generation=p.generation AND r.world_epoch=p.world_epoch AND r.arrival_motion_ms>?20)
  ON CONFLICT DO NOTHING${atomic?'':' RETURNING *'}`)
  .bind(...bind,proofId,topologyVersion,clock.revision,p.foot_revision,p.world_ms,p.motion_ms,
   newReceiptId,clock.protocol,resumableLine,stamp.cycle,stamp.from,stamp.to,stamp.arrivalPhase,p.x,p.y,clock.motionMs,...(handoff?[frame.controlRevision,frame.blockerRevision,clock.worldMs]:[]),...(sceneFence?[frame.observationRevision,frame.groundRevision]:[]));
 if(atomic){
  // A SQLite RETURNING row can be yielded before deferred FK validation.
  // Wait for the write to finish and affirm both records via a clean read.
  await write.run();
  const pair=await recorded();
  return pair?present(pair,pair.receipt_id!==newReceiptId,true):bad('boarding-transaction-failed');
 }
 const row=await write.first();
 if(row)return present(row,false,false);
 const same=await recorded();
 return same?present(same,true,atomic):bad('boarding-cursor-changed-or-already-issued');
}
