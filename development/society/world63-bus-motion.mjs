// Private bridge for an authoritative scene, never a player request body.
// The enrollment trigger captures placement. The scene supplies vehicle/obstacle
// observations. Missing samples fail closed; no automatic spawn on login.
import {compileApricotBus,apricotBusAt} from '../../site/city2d-physical-bus.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {planWorld63StreetHop} from './world63-street-hop.mjs';
import {readConfirmedRideGeometry,officialBusMotion} from './confirmed-bus-rides.mjs';
import {sharedConfirmedBusSeat} from './world63-shared-confirmed-bus-seat.mjs';

function sidewalk(world,x,y){
 const tile=world.at(x,y);
 return !!tile&&!tile.lake&&!tile.network?.tunnel&&!blocker('street',x,y,world,true)&&
  !pedestrianRoadPlace(tile,x,y);
}
export function surveyedSeatRoute(world){
 const route=compileApricotBus(world);
 if(!route)return null;
 // Widening left the old pole on the lane boundary. Keep the physical bus
 // and door fixed; use the inward sidewalk 0.25 metres beyond the pole.
 const stations=route.stations.map(s=>({...s,footY:s.footY+6*s.d}));
 for(const s of stations){
  if(!sidewalk(world,s.footX,s.footY)||s.footX!==s.doorX||Math.abs(s.footY-s.doorY)>=44)return null;
  for(let y=Math.min(s.footY,s.doorY);y<=Math.max(s.footY,s.doorY);y++)
   if(blocker('street',s.footX,y,world,true))return null;
 }
 return {...route,stations};
}
const keys=a=>[a.uid,a.cid,a.generation,a.worldEpoch];
const scope='uid=? AND cid=? AND generation=? AND world_epoch=?';
const current='EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)';
const fail=code=>({ok:false,code});

export async function persistentSeatService({db,world,clearPath,vehicleFrame}){
 if(typeof clearPath!=='function'||typeof vehicleFrame!=='function')return null;
 const route=surveyedSeatRoute(world),digest=await readConfirmedRideGeometry(route);
 if(!digest)return null;
 const {foot,step,place}=streetMotion({world,db,digest,clearPath});
 async function observeBoarding(ctx,a){
  const row=await foot(a);
  if(!row||row.seq<1||!sidewalk(world,row.x,row.y))return null;
  const bus=apricotBusAt(a.clock.motionMs,route);
  if(!bus?.stopped||Math.hypot(row.x-bus.footX,row.y-bus.footY)>12)return null;
  const live=await vehicleFrame(a,ctx.eventId);
  if(live?.source!=='committed-vehicle-frame'||live.action!=='board'||live.eventId!==ctx.eventId||
    live.epoch!==a.worldEpoch||live.revision!==a.clock.revision||live.version!==a.expectedVersion||
    live.motionMs!==a.clock.motionMs||live.route!==bus.route||live.cycle!==bus.cycle||
    live.atStop!==bus.atStop||live.speed!==0||live.doorOpen!==true||
    live.doorX!==bus.doorX||live.doorY!==bus.doorY||!live.availableSeats?.includes(live.seatId)||
    !Array.isArray(live.availableSeats))return null;
  if(await clearPath(a,{x:row.x,y:row.y},{x:bus.doorX,y:bus.doorY})!==true)return null;
  return {...ctx,source:'world63-committed-motion',motion:{boundFoot:true,walkReceipt:row.receipt,
   seatReceipt:ctx.eventId,movementStream:'world63-bus-motion',geometryDigest:digest,
   foot:{mode:'foot',room:'street',x:row.x,y:row.y,sequence:row.seq,worldMs:row.world_ms,motionMs:row.motion_ms},
   seat:{mode:'bus-seat',seatId:live.seatId,route:bus.route,vehicleId:bus.route,cycle:bus.cycle,
    from:bus.atStop,to:bus.nextStop,sequence:row.seq+1,worldMs:a.clock.worldMs,motionMs:a.clock.motionMs}}};
 }
 const verifiedCurb=async({x,y,stop,actor})=>{
  const s=route.stations.find(p=>p.name===stop);
  return !!s&&Math.hypot(x-s.footX,y-s.footY)<=12&&sidewalk(world,x,y)&&
   await clearPath(actor,{x,y},{x:s.doorX,y:s.doorY})===true;
 };
 async function fencedArrival({actor:a,statement,expectedLease,point}){
  const ride=await db.prepare('SELECT * FROM world63_confirmed_bus_rides WHERE '+scope+
   ' AND lease_id=? AND foot_receipt IS NOT NULL AND clock_revision=? AND delivered_motion_ms IS NULL')
   .bind(...keys(a),expectedLease,a.clock.revision).first();
  if(!ride)return false;
  const arrival=await vehicleFrame(a,expectedLease);
  const s=route.stations.find(p=>p.name===ride.to_stop);
  if(!s||arrival?.source!=='committed-vehicle-frame'||arrival.action!=='arrive'||arrival.lease!==expectedLease||
    arrival.epoch!==a.worldEpoch||arrival.revision!==a.clock.revision||arrival.version!==a.expectedVersion||
    arrival.route!==ride.route_key||arrival.boardedCycle!==ride.cycle||arrival.atStop!==ride.to_stop||
    arrival.motionMs!==a.clock.motionMs||arrival.speed!==0||arrival.doorOpen!==true||
    arrival.doorX!==s.doorX||arrival.doorY!==s.doorY||arrival.seatId!==ride.seat_id||
    await clearPath(a,{x:s.doorX,y:s.doorY},point)!==true)return false;
  return !!await statement.first();
 }
 const api=sharedConfirmedBusSeat({route,verifiedCurb,observeBoarding,fencedArrival,step,place});
 // Don't mix the identity lookup of one environment with another's poses.
 return Object.fromEntries(Object.entries(api).map(([name,fn])=>[name,(req,env,arg)=>
  env?.XILE_DB===db?fn(req,env,arg):fail('different-world')]));
}

export function streetMotion({world,db,digest,clearPath,exclusiveFirst=()=>false}){
 const foot=a=>db.prepare('SELECT * FROM world63_bus_motion WHERE '+scope+
  ' AND lease IS NULL AND topology=? AND revision=? AND '+current)
  .bind(...keys(a),digest,a.clock.revision,a.expectedVersion).first();
 async function place(connection,a){
  if(connection!==db||a.generation!==1||officialBusMotion(a.clock)===null||a.clock.paused)
   return fail('initial-scene-unavailable');
  const origin=await db.prepare(`SELECT o.x,o.y,o.registration FROM world63_birth_motion_origin o
   JOIN society_entities e ON e.kind='people' AND e.entity_id=o.uid AND e.revision=o.revision
   WHERE o.uid=? AND o.cid=? AND o.world_epoch=? AND o.revision<=?
   AND json_extract(e.body,'$.cid')=o.cid AND json_extract(e.body,'$.birthHome.registration')=o.registration
   AND json_extract(e.body,'$.birthHome.x')=o.x AND json_extract(e.body,'$.birthHome.y')=o.y
   AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=o.uid)`)
   .bind(a.uid,a.cid,a.worldEpoch,a.expectedVersion).first();
  if(!origin||!sidewalk(world,origin.x,origin.y)||await clearPath(a,origin,origin)!==true)
   return fail('no-new-safe-placement');
  // Exclusive first-placement proof is valid only while the same unplaced
  // closed domain still exists. Recheck its mutable simulation predicates in
  // the INSERT statement, not by trusting an earlier independent DB read.
  const guarded=exclusiveFirst(),additional=guarded?` AND EXISTS(
   SELECT 1 FROM society_world w WHERE singleton=1
    AND COALESCE(json_type(w.body,'$.assemblies'),'array')='array'
    AND COALESCE(json_array_length(w.body,'$.assemblies'),0)=0
    AND COALESCE(json_type(w.body,'$.couriers'),'array')='array'
    AND COALESCE(json_array_length(w.body,'$.couriers'),0)=0)
   AND NOT EXISTS(SELECT 1 FROM world63_bus_motion)
   AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides)
   AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=?)
   AND EXISTS(SELECT 1 FROM world63_birth_motion_origin o JOIN society_entities e
     ON e.kind='people' AND e.entity_id=o.uid AND e.revision=o.revision
     WHERE o.uid=? AND o.cid=? AND o.world_epoch=?
     AND o.x=? AND o.y=? AND o.registration=?
     AND json_extract(e.body,'$.cid')=o.cid
     AND json_extract(e.body,'$.birthHome.registration')=o.registration
     AND json_extract(e.body,'$.birthHome.x')=o.x AND json_extract(e.body,'$.birthHome.y')=o.y)
   `:'';
  const row=await db.prepare(`INSERT INTO world63_bus_motion
   (uid,cid,generation,world_epoch,topology,revision,seq,receipt,world_ms,motion_ms,x,y)
   SELECT ?,?,?,?,?,?,0,?,?,?,?,? WHERE `+current+additional+`
   ON CONFLICT DO NOTHING RETURNING seq,x,y`)
   .bind(...keys(a),digest,a.clock.revision,crypto.randomUUID(),a.clock.worldMs,a.clock.motionMs,
     origin.x,origin.y,a.expectedVersion,...(guarded?[a.uid,a.uid,a.cid,a.worldEpoch,origin.x,origin.y,origin.registration]:[])).first();
  return row?{ok:true,...row}:fail('already-placed-or-stale');
 }
 async function step(connection,a,intent){
  if(connection!==db)return fail('different-world');
  const row=await foot(a);
  if(!row)return fail('no-foot-source');
  const accepted={source:'street-hop',cid:a.cid,worldEpoch:a.worldEpoch,generation:a.generation,
   room:'street',topologyVersion:digest,clockRevision:row.revision,worldMs:row.world_ms,
   motionMs:row.motion_ms,x:row.x,y:row.y,sequence:row.seq};
  const plan=planWorld63StreetHop({actor:a,accepted,step:intent,world,clock:a.clock,topologyVersion:digest});
  if(!plan||await clearPath(a,plan.expected,plan.next)!==true)return fail('step-blocked');
  const {x,y,worldMs,motionMs,sequence}=plan.next;
  const changed=await db.prepare('UPDATE world63_bus_motion SET seq=?,receipt=?,world_ms=?,motion_ms=?,x=?,y=? WHERE '+
   scope+' AND seq=? AND receipt=? AND lease IS NULL AND topology=? AND revision=? AND '+current+' RETURNING seq,x,y')
   .bind(sequence,crypto.randomUUID(),worldMs,motionMs,x,y,...keys(a),row.seq,row.receipt,digest,row.revision,a.expectedVersion).first();
  return changed?{ok:true,...changed}:fail('step-race');
 }
 return {foot,step,place};
}
