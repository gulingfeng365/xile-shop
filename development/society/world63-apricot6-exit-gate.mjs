// Read-only observation of the original seat at its audited destination.
// This is not a movement permit, arrival receipt, HTTP endpoint or fee.
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
import {apricotBusAt} from '../../site/city2d-physical-bus.js';
import {resumableLine,stampApricotBoarding} from '../../site/city2d-bus-continuation.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {pedestrianVehicleBlocked,stationaryRoadOverlap,streetBusStandingPoint,visibleStreetBusBoarding} from '../../site/city2d-traffic.js';
import {blocker} from '../../site/city2d-geometry.js';
const key=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=128;
const natural=v=>Number.isSafeInteger(v)&&v>=0;
const bad=code=>({ok:false,code});
const isBody=b=>b&&[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&
  b.halfLength>0&&b.halfWidth>0&&(b.level==='surface'||b.level==='underpass');

// Server actor/clock and same-sample obstacles are supplied only by their
// authoritative owners. No destination, movement or position from a client.
async function verifyApricot6Exit(db,actor,{freePilotApproved=false,topologyVersion,route,world,
 readAuthoritativeExitFrame}={}){
 if(!db?.prepare||freePilotApproved!==true||route?.key!==resumableLine||!key(topologyVersion))
  return bad('pilot-not-open');
 if(!key(actor?.uid)||!key(actor.cid)||!natural(actor.generation)||actor.generation===0||
    !key(actor.worldEpoch)||actor.restricted!==false)return bad('not-admitted');
 let clock;
 try{clock=admittedWorldClock(actor.clock,{dual:true})}catch{return bad('clock-unavailable')}
 if(clock.paused||clock.protocol!==dualPhaseV1)return bad('clock-unavailable');
 const current=()=>db.prepare(`WITH epoch(id) AS (
    SELECT CASE WHEN command='initial-national-world' THEN request_id||':'||world_ms END
    FROM society_receipts WHERE actor='' AND delta=0 AND (
      (request_id='national-initial-world.formal.v1' AND version=1) OR
      (request_id='national-initial-world.formal.v2' AND version=2))
    ORDER BY version DESC LIMIT 1)
  SELECT r.receipt_id,r.route_key,r.vehicle_id,r.cycle,r.from_stop,r.to_stop,
   r.boarded_motion_ms,r.arrival_motion_ms,r.boarded_world_ms,r.clock_revision
  FROM world63_apricot6_active_seats s JOIN world63_apricot6_boarding_receipts r ON r.receipt_id=s.receipt_id AND
   r.uid=s.uid AND r.cid=s.cid AND r.generation=s.generation AND r.world_epoch=s.world_epoch AND
   r.topology_version=s.topology_version AND r.cycle=s.service_cycle AND r.vehicle_id=s.vehicle_id
  JOIN epoch ON epoch.id=s.world_epoch
  JOIN society_world w ON w.singleton=1 AND w.version>0 AND json_extract(w.body,'$.format')=2
  JOIN society_entities e ON e.kind='people' AND e.entity_id=s.uid AND e.revision<=w.version
  WHERE s.uid=?1 AND s.cid=?2 AND s.generation=?3 AND s.world_epoch=?4 AND s.topology_version=?5
   AND s.revoked_motion_ms IS NULL AND s.assigned_motion_ms>=r.boarded_motion_ms AND s.assigned_motion_ms<=?6
   AND r.route_key=?7 AND r.vehicle_id=?7 AND r.clock_epoch=?8 AND r.boarded_motion_ms<=?6
   AND r.boarded_world_ms<=?9 AND r.clock_revision<=?10 AND r.fare=0
   AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=?2
   AND json_type(e.body,'$.generation')='integer' AND json_extract(e.body,'$.generation')=?3
   AND COALESCE(json_type(e.body,'$.incident'),'null')='null' AND
   COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(e.body,'$.deceased'),0)=0 AND
   COALESCE(json_extract(e.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')`)
  .bind(actor.uid,actor.cid,actor.generation,actor.worldEpoch,topologyVersion,clock.motionMs,resumableLine,
   clock.protocol,clock.worldMs,clock.revision).first();
 const row=await current();
 if(!row||!natural(row.boarded_motion_ms)||!natural(row.boarded_world_ms)||!natural(row.clock_revision)||
    !natural(row.cycle)||!Number.isFinite(row.arrival_motion_ms))return bad('no-original-seat');
 const first=apricotBusAt(row.boarded_motion_ms,route);
 const stamp=first&&stampApricotBoarding({phase:row.boarded_motion_ms,route,from:row.from_stop,to:row.to_stop,observed:first});
 if(!stamp||stamp.cycle!==row.cycle||stamp.arrivalPhase!==row.arrival_motion_ms)return bad('receipt-service-mismatch');
 if(clock.motionMs<stamp.arrivalPhase)return bad('not-arrived');
 const bus=apricotBusAt(clock.motionMs,route);
 const expectedCycle=row.cycle+(route.stations[0]?.name===row.to_stop?1:0);
 if(!bus?.stopped||bus.atStop!==row.to_stop||bus.nextStop!==row.from_stop||
    bus.route!==row.vehicle_id||bus.cycle!==expectedCycle)return bad('original-bus-not-open-at-destination');
 const door=streetBusAccess(bus,'公交'),point=streetBusStandingPoint(bus,door);
 if(!door||door.side!==1||!point||![point.x,point.y].every(Number.isFinite)||
    Math.hypot(door.curbX-stamp.curb.x,door.curbY-stamp.curb.y)>.01)return bad('destination-door-unverified');
 if(!world?.at||typeof readAuthoritativeExitFrame!=='function')return bad('exit-authority-unavailable');
 const expected={uid:actor.uid,cid:actor.cid,generation:actor.generation,
  worldEpoch:actor.worldEpoch,topologyVersion,receiptId:row.receipt_id,vehicleId:row.vehicle_id,
  boardedCycle:row.cycle,arrivalCycle:bus.cycle,stop:row.to_stop,clockRevision:clock.revision,motionMs:clock.motionMs,worldMs:clock.worldMs};
 Object.freeze(expected);
 const frame=await readAuthoritativeExitFrame(expected);
 if(!frame||Object.entries(expected).some(([k,v])=>frame[k]!==v)||
    !Array.isArray(frame.bodies)||!frame.bodies.every(isBody))return bad('exit-authority-unavailable');

 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const surface=frame.bodies.filter(b=>b.level==='surface'&&(b.kind!=='bus'||b.route!==bus.route||
   Math.hypot(b.x-bus.x,b.y-bus.y)>.01));
 const landing={x:point.x,y:point.y,c:1,s:0,halfLength:7,halfWidth:7,level:'surface'};
 // Keep the shared static curb envelope, but also sweep OUT, rather than
 // repurposing a possible pedestrian separation while heading into the bus.
 if(!visibleStreetBusBoarding(bus,bus,point.x,point.y,{walkable,bodies:frame.bodies})||
    surface.some(b=>stationaryRoadOverlap(landing,b))||
    pedestrianVehicleBlocked(surface,door.thresholdX,door.thresholdY,point.x,point.y))
  return bad('right-door-path-blocked');
 // A concurrent withdrawal/role swap while querying the live frame must
 // not turn a clear corridor into positive state for an obsolete seat.
 const after=await current();
 if(after?.receipt_id!==row.receipt_id||after.arrival_motion_ms!==row.arrival_motion_ms||
    after.cycle!==row.cycle)return bad('no-original-seat');
 return {ok:true,
  publicState:{ok:true,state:'door-open',route:row.route_key,vehicleId:row.vehicle_id,
   boardedCycle:row.cycle,arrivalCycle:bus.cycle,stop:row.to_stop},
  fence:{...expected,fromStop:row.from_stop,arrivalMotionMs:row.arrival_motion_ms,
   frameRevision:frame.frameRevision,controlRevision:frame.controlRevision,
   blockerRevision:frame.blockerRevision,x:point.x,y:point.y}};
}

// Never disclose the landing location, receipt key, or a movement capability
// through the observation API.
export async function observeApricot6Exit(db,actor,options){
 const verified=await verifyApricot6Exit(db,actor,options);
 return verified.ok?verified.publicState:verified;
}

// Offline trial: move the **isolated** trusted motion cursor and mark the
// original seat closed in one SQLite statement, never through a request body.
// Its committed obstruction/pose frame and cursor must be issued by the SAME
// trusted movement owner. Any relevant blocker, actor or clock change must
// first replace/retire this exact cursor version. No deployed producer exists.
export async function closeApricot6SeatAtArrival(db,actor,options){
 const verified=await verifyApricot6Exit(db,actor,options);
 if(!verified.ok)return verified;
 const f=verified.fence;
 const handoff=options?.requireMotionHandoff===true;
 if(!natural(f.frameRevision)||handoff&&(!natural(f.controlRevision)||!natural(f.blockerRevision)||
    f.frameRevision>=Number.MAX_SAFE_INTEGER||f.controlRevision>=Number.MAX_SAFE_INTEGER))
  return bad('exit-authority-unavailable');
 try{
  const committed=await db.prepare(`UPDATE world63_apricot6_exit_motion
   SET locomotion='street-foot',landing_x=?15,landing_y=?16,exit_commit_id=?6${handoff?
    ',control_exit_id=?6,observed_control_revision=?19,observed_blocker_revision=?20':''}
   WHERE uid=?1 AND cid=?2 AND generation=?3 AND world_epoch=?4 AND topology_version=?5
    AND seat_id=?6 AND vehicle_id=?7 AND boarded_cycle=?8 AND arrival_cycle=?9 AND stop=?10
    AND clock_revision=?11 AND motion_ms=?12 AND world_ms=?13 AND frame_revision=?14
    AND locomotion='seated' AND exit_commit_id IS NULL
    AND (SELECT foreign_keys FROM pragma_foreign_keys)=1${handoff?`
    AND EXISTS(
     SELECT 1 FROM world63_apricot6_motion_control c
     WHERE c.uid=?1 AND c.cid=?2 AND c.generation=?3 AND c.world_epoch=?4 AND c.topology_version=?5
      AND c.locomotion='bus-seat' AND c.receipt_id=?6 AND c.clock_revision=?11
      AND c.motion_ms=?12 AND c.world_ms=?13 AND c.frame_revision=?14
      AND c.control_revision=?19 AND c.blocker_revision=?20
    )`:''}
    AND EXISTS(
      SELECT 1 FROM world63_apricot6_active_seats s
      JOIN world63_apricot6_boarding_receipts r ON r.receipt_id=s.receipt_id
      JOIN society_world w ON w.singleton=1 AND w.version>0 AND json_extract(w.body,'$.format')=2
      JOIN society_entities e ON e.kind='people' AND e.entity_id=s.uid AND e.revision<=w.version
      WHERE s.receipt_id=?6 AND s.uid=?1 AND s.cid=?2 AND s.generation=?3
       AND s.world_epoch=?4 AND s.topology_version=?5 AND s.service_cycle=?8 AND s.vehicle_id=?7
       AND s.revoked_motion_ms IS NULL AND s.assigned_motion_ms>=r.boarded_motion_ms AND s.assigned_motion_ms<=?12
       AND r.uid=s.uid AND r.cid=s.cid AND r.generation=s.generation AND r.world_epoch=s.world_epoch
       AND r.topology_version=s.topology_version AND r.cycle=s.service_cycle AND r.vehicle_id=s.vehicle_id
       AND r.route_key=?7 AND r.fare=0 AND r.clock_epoch='world63-dual-phase-v1'
       AND r.to_stop=?10 AND r.from_stop=?17 AND r.arrival_motion_ms=?18
       AND r.boarded_world_ms<=?13 AND r.clock_revision<=?11
       AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=?2
       AND json_type(e.body,'$.generation')='integer' AND json_extract(e.body,'$.generation')=?3
       AND COALESCE(json_type(e.body,'$.incident'),'null')='null'
       AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased'
       AND COALESCE(json_extract(e.body,'$.deceased'),0)=0
       AND COALESCE(json_extract(e.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
       AND (SELECT CASE WHEN command='initial-national-world' THEN request_id||':'||world_ms END
         FROM society_receipts WHERE actor='' AND delta=0 AND (
          (request_id='national-initial-world.formal.v1' AND version=1) OR
          (request_id='national-initial-world.formal.v2' AND version=2))
         ORDER BY version DESC LIMIT 1)=?4
    )`).bind(f.uid,f.cid,f.generation,f.worldEpoch,f.topologyVersion,f.receiptId,f.vehicleId,
    f.boardedCycle,f.arrivalCycle,f.stop,f.clockRevision,f.motionMs,f.worldMs,f.frameRevision,
    f.x,f.y,f.fromStop,f.arrivalMotionMs,...(handoff?[f.controlRevision,f.blockerRevision]:[])).run();
  if((committed?.meta?.changes??committed?.changes)!==1)return bad('stale-exit-or-seat');
 }catch{return bad('exit-write-unavailable')}
 return {...verified.publicState,state:'seat-closed'};
}
