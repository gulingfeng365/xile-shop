// Optional server-only refresh for an existing seat. Never register an
// endpoint in R134 until its authoritative curb and seat producers exist.
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
import {apricotBusAt} from '../../site/city2d-physical-bus.js';
import {resumableLine,stampApricotBoarding} from '../../site/city2d-bus-continuation.js';

const value=x=>typeof x==='string'&&!!x&&x.trim()===x&&x.length<=128;
const time=x=>Number.isSafeInteger(x)&&x>=0;
const activeClock=c=>{
 try{const t=admittedWorldClock(c,{dual:true});return t.protocol===dualPhaseV1?t:null}catch{return null}
};
const none=()=>({ok:true,state:'none'});

// Request data is not used as a seat selector. Receipt, seat and current
// life are bound by the same read statement in the exact initialized world.
export async function readApricot6Seat(db,uid,clock,{route,topologyVersion}={}){
 if(!db?.prepare||!value(uid)||route?.key!==resumableLine||!value(topologyVersion))return none();
 const now=activeClock(clock);
 if(!now)return {ok:false,code:'clock-unavailable'};
 const entry=await db.prepare(`WITH epoch AS (
  SELECT CASE WHEN command='initial-national-world' THEN request_id||':'||world_ms END AS id
  FROM society_receipts WHERE actor='' AND delta=0 AND (
   (request_id='national-initial-world.formal.v1' AND version=1) OR
   (request_id='national-initial-world.formal.v2' AND version=2))
  ORDER BY version DESC LIMIT 1
 )
 SELECT receipt.route_key,receipt.vehicle_id,receipt.cycle,receipt.from_stop,receipt.to_stop,
  receipt.boarded_world_ms,receipt.boarded_motion_ms,receipt.arrival_motion_ms,receipt.clock_revision
 FROM world63_apricot6_active_seats seat
 JOIN world63_apricot6_boarding_receipts receipt ON receipt.receipt_id=seat.receipt_id AND
  receipt.uid=seat.uid AND receipt.cid=seat.cid AND receipt.generation=seat.generation AND
  receipt.world_epoch=seat.world_epoch AND receipt.topology_version=seat.topology_version AND
  receipt.cycle=seat.service_cycle AND receipt.vehicle_id=seat.vehicle_id
 JOIN epoch ON epoch.id=seat.world_epoch
 JOIN society_world w ON w.singleton=1 AND w.version>0 AND json_extract(w.body,'$.format')=2
 JOIN society_entities actor ON actor.kind='people' AND actor.entity_id=seat.uid AND actor.revision<=w.version
 WHERE seat.uid=?1 AND seat.revoked_motion_ms IS NULL AND receipt.topology_version=?2 AND
  receipt.route_key=?3 AND receipt.clock_epoch=?4 AND receipt.boarded_motion_ms<=?5 AND seat.assigned_motion_ms<=?5 AND
  seat.assigned_motion_ms>=receipt.boarded_motion_ms AND receipt.arrival_motion_ms>?5 AND
  receipt.boarded_world_ms<=?6 AND receipt.clock_revision<=?7 AND
  json_type(actor.body,'$.cid')='text' AND json_extract(actor.body,'$.cid')=receipt.cid AND
  json_type(actor.body,'$.generation')='integer' AND json_extract(actor.body,'$.generation')=receipt.generation AND
  COALESCE(json_type(actor.body,'$.incident'),'null')='null' AND
  COALESCE(json_extract(actor.body,'$.lifeStatus'),'')<>'deceased' AND
  COALESCE(json_extract(actor.body,'$.deceased'),0)=0 AND
  COALESCE(json_extract(actor.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')`)
  .bind(uid,topologyVersion,resumableLine,now.protocol,now.motionMs,now.worldMs,now.revision).first();
 if(!entry||!time(entry.boarded_world_ms)||!time(entry.boarded_motion_ms)||!time(entry.clock_revision)||
  !time(entry.cycle)||!Number.isFinite(entry.arrival_motion_ms)||entry.vehicle_id!==resumableLine)return none();
 const original=apricotBusAt(entry.boarded_motion_ms,route);
 const stamp=original&&stampApricotBoarding({
  phase:entry.boarded_motion_ms,route,from:entry.from_stop,to:entry.to_stop,observed:original
 });
 if(!stamp||stamp.cycle!==entry.cycle||stamp.arrivalPhase!==entry.arrival_motion_ms||
  now.motionMs>=stamp.arrivalPhase)return none();
 const vehicle=apricotBusAt(now.motionMs,route);
 if(!vehicle||vehicle.route!==entry.route_key||vehicle.cycle!==entry.cycle||
  vehicle.nextStop!==entry.to_stop||vehicle.stopped&&vehicle.atStop!==entry.from_stop||
  ![vehicle.x,vehicle.y,vehicle.angle].every(Number.isFinite))return none();
 return {ok:true,state:vehicle.stopped?'seated':'riding',paused:now.paused,route:entry.route_key,
  vehicleId:entry.vehicle_id,cycle:entry.cycle,from:entry.from_stop,to:entry.to_stop,
  vehicle:{x:vehicle.x,y:vehicle.y,angle:vehicle.angle,stopped:vehicle.stopped}};
}

const path='/api/world/world63/society/apricot6-active-seat';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const reply=(body,status=200)=>Response.json(body,{headers,status});
// authenticateWorld63 and readAuthority are trusted R134 server functions,
// supplied at wiring, never read from request data. No public binding here.
export function apricot6SeatReadEntry({enabled=false,authenticateWorld63,readAuthority,route,topologyVersion}={}){
 return async (request,env)=>{
  const url=new URL(request.url);
  if(enabled!==true||typeof authenticateWorld63!=='function'||typeof readAuthority!=='function'||
   url.pathname!==path||route?.key!==resumableLine||!value(topologyVersion))return reply({ok:false,code:'not-open'},404);
  if(request.method!=='GET')return reply({ok:false,code:'read-only'},405);
  if(url.search)return reply({ok:false,code:'request-query-disabled'},400);
  const origin=request.headers.get('origin');
  if(request.headers.get('X-Xile-Map-Mode')!=='national-63'||origin!==null&&origin!==url.origin)
   return reply({ok:false,code:'wrong-context'},403);
  try{
   const uid=await authenticateWorld63(request,env);
   if(!value(uid))return uid instanceof Response?uid:reply({ok:false,code:'identity-required'},401);
   const owner=await readAuthority(env,uid);
   if(owner?.ok!==true||owner.uid!==uid)return reply({ok:false,code:'clock-unavailable'},503);
   const result=await readApricot6Seat(env.XILE_DB,uid,owner.clock,{route,topologyVersion});
   return reply(result,result.ok?200:503)
  }catch{return reply({ok:false,code:'seat-unavailable'},503)}
 }
}
