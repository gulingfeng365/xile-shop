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
export async function observeApricot6Exit(db,actor,{freePilotApproved=false,topologyVersion,route,world,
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
  boardedCycle:row.cycle,arrivalCycle:bus.cycle,stop:row.to_stop,clockRevision:clock.revision,motionMs:clock.motionMs};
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
 return {ok:true,state:'door-open',route:row.route_key,vehicleId:row.vehicle_id,
  boardedCycle:row.cycle,arrivalCycle:bus.cycle,stop:row.to_stop};
}
