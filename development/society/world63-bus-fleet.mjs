import {readConfirmedPassengerLoad} from './world63-passenger-authority.mjs';
import {readClock} from './worker.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
// Workload for the private simulation owner. Never import this into browser code.
// R357 routes are independent of retired apricot-north-bus:06 geometry.
import {surveyLine,fleet} from '../../site/city2d-apricot-network.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {flows,createRoadClearance,stationaryRoadOverlap,roadVehicleFootprint,
 streetBusStandingPoint,visibleStreetBusBoarding} from '../../site/city2d-traffic.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {streetMotion} from './world63-bus-motion.mjs';
import {occupiedLanding,pedestrianVehicleBlocked} from '../../site/city2d-traffic.js';
import {completeCoverage,citySeatInventory} from './world63-bus-inventory.mjs';
import {sessionActor} from './world63-shared-confirmed-bus-seat.mjs';
import {readSceneFrame} from './world63-scene-authority.mjs';
import {isolatedFirstPlacement} from './world63-isolated-first-placement.mjs';

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const validBody=b=>b&&[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&
 Math.abs(b.c*b.c+b.s*b.s-1)<.0001&&b.halfLength>0&&b.halfWidth>0;
const bodyOf=v=>({...roadVehicleFootprint(v),kind:v.bus?'bus':'car',level:'surface',route:v.route});
// A new immutable road layer is fully re-surveyed. Every route pose must still
// match the approved timetable geometry before an old seat can resume. Counts
// of unrelated roadworks in other towns are not a seat or foot topology.
const ground=w=>(w.busGroundRevision?.()??0)-(w.municipalInitialGroundDelta??0);
const epoch=f=>f.epoch.id+':'+f.epoch.at;
const denied=code=>({ok:false,code});
const stamp=(f,surface)=>[f.clock.revision,f.expectedVersion,f.clock.worldMs,f.clock.motionMs,surface.version];
function exactSurface(f,s){
 return s?.complete===true&&completeCoverage(s)&&s.epoch===epoch(f)&&s.revision===f.clock.revision&&s.worldVersion===f.expectedVersion&&
  s.motionMs===f.clock.motionMs&&natural(s.version)&&Array.isArray(s.bodies)&&s.bodies.every(validBody);
}
function loadLine(world,line,cache){
 const work=surveyLine(world,line,cache);
 let item;
 do item=work.next();while(!item.done);
 return item.value;
}
// Compile once per stable ground revision. A cold survey may be expensive:
// the external scheduler owns initialization, never a player action.
export function serverCityFleet({world,db,numbers,readSurface,actorScope=null}){
 if(actorScope!==null&&(!actorScope||typeof actorScope.uid!=='string'||!actorScope.uid||
   typeof actorScope.cid!=='string'||!actorScope.cid||!natural(actorScope.generation)||actorScope.generation<1))return null;
 const only=actorScope===null?null:Object.freeze({...actorScope});
 const allowed=a=>!only||a?.uid===only.uid&&a.cid===only.cid&&a.generation===only.generation;
 if(!world||!db||typeof readSurface!=='function'||!Array.isArray(numbers)||!numbers.length||
  numbers.some(n=>!Number.isInteger(n)||!apricotLines[n-1])||new Set(numbers).size!==numbers.length)return null;
 const revision=ground(world),tables=[],byRoute=new Map(),cache=new Map();
 for(const n of numbers){
  const table=loadLine(world,apricotLines[n-1],cache);
  if(!table||ground(world)!==revision)return null;
  tables.push(table);
  for(const run of table.runs)byRoute.set(run.r.key,{table,run});
 }
 const last=(f,id)=>db.prepare('SELECT * FROM world63_bus_vehicle_frames WHERE world_epoch=? AND vehicle_id=?')
  .bind(epoch(f),id).first();
 function scene(f,key){
  const record=byRoute.get(key);
  if(!record||ground(world)!==revision)return null;
  const {run,table}=record,t=f.clock.motionMs;
  const all=tables.flatMap(v=>fleet(v,t,revision));
  const bus=all.find(b=>b.route===key);
  if(!bus||!natural(bus.cycle))return null;
  const base=bus.arrivalPhase-run.arrival;
  const point=table.points.get(run.from);
  const dwell=t>=base+run.open&&t<base+run.close&&bus.stopped===true&&bus.atStop===run.from&&
   bus.nextStop===run.to&&!bus.alightOnly&&!bus.layover;
  return {bus,all,point,dwell};
 }
 // Dynamic vehicles outside this service, parked cars, crossing people and
 // other authorities must be supplied by the same server scene version.
 function clear(f,{bus,all,dwell,point},surface,foot=point){
  if(!dwell||!streetBusAccess(bus)||!point)return false;
  const standing=streetBusStandingPoint(bus);
  if(!standing||Math.hypot(point.x-standing.x,point.y-standing.y)>.001)return false;
  const own=bodyOf(bus);
  if(!clearDriveHull(world,[own.halfLength,own.halfWidth],bus.x,bus.y,bus.angle))return false;
  const others=all.filter(b=>b!==bus).map(bodyOf).concat(surface.bodies.filter(b=>b.level!=='underpass'));
  if(others.some(b=>stationaryRoadOverlap(own,b)))return false;
  const bodies=[own,...others];
  // Same shared street clock, deterministic lane model and bumper clearance.
  // Adjacent tiles matter when a long vehicle straddles a boundary.
  const tiles=new Map();
  for(const dx of [-320,0,320])for(const dy of [-320,0,320]){
   const tile=world.at(bus.x+dx,bus.y+dy);
   if(!tile)return false;
   tiles.set(tile.key,tile);
  }
  const t=f.clock.motionMs;
  const traffic=[...tiles.values()].flatMap(tile=>flows(tile,t));
  const lane=createRoadClearance()(traffic,bodies,t,bodyOf,null,world).map(bodyOf);
  if(lane.some(b=>stationaryRoadOverlap(own,b)))return false;
  return visibleStreetBusBoarding(bus,bus,foot.x,foot.y,{
   walkable:(x,y)=>!blocker('street',x,y,world,true),bodies:bodies.concat(lane)});
 }
 const seal=async(f,current,surface,write)=>{
  const {bus}=current,key=bus.route;
  const valid=exactSurface(f,surface)&&ground(world)===revision;
  const g=byRoute.get(key);
  const inventory=valid&&current.dwell?citySeatInventory(g.table,g.run,bus,surface):null;
  const latest=()=>db.prepare('SELECT * FROM world63_bus_surfaces WHERE world_epoch=? AND vehicle_id=?')
   .bind(epoch(f),bus.vehicleId).first();
  const row=await latest();
  if(!valid||current.dwell&&!inventory){
   // Never preserve a previously open gate after an incomplete owner sample.
   if(row&&row.motion_ms<=f.clock.motionMs)
    await db.prepare('DELETE FROM world63_bus_surfaces WHERE token=? RETURNING token').bind(row.token).first();
   return null;
  }
  const body=JSON.stringify({route:key,cycle:bus.cycle,coverage:surface.coverage,
   bodies:surface.bodies.map(b=>[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth,b.kind??null,b.level??null]),inventory});
  const {revision:rev,motionMs}=f.clock;
  const same=row&&row.revision===rev&&row.world_version===f.expectedVersion&&row.surface_version===surface.version;
  if(same&&row.body===body&&row.motion_ms===motionMs)return row.token;
  if(row&&(row.motion_ms>motionMs||row.revision>rev||row.world_version>f.expectedVersion||
   row.revision===rev&&row.surface_version>surface.version))return null;
  if(!write&&same&&row.body===body&&motionMs-row.motion_ms<=100)return row.token;
  if(!write||same&&row.motion_ms===motionMs){
   if(row)await db.prepare('DELETE FROM world63_bus_surfaces WHERE token=? RETURNING token').bind(row.token).first();
   return null;
  }
  const token=crypto.randomUUID();
  const ack=await db.prepare(`INSERT INTO world63_bus_surfaces SELECT ?,?,?,?,?,?,?,?
   WHERE EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)
   AND (SELECT token FROM world63_bus_surfaces WHERE world_epoch=? AND vehicle_id=?) IS ?
   ON CONFLICT(world_epoch,vehicle_id) DO UPDATE SET revision=excluded.revision,world_version=excluded.world_version,
    motion_ms=excluded.motion_ms,surface_version=excluded.surface_version,token=excluded.token,body=excluded.body
   RETURNING token`).bind(epoch(f),bus.vehicleId,rev,f.expectedVersion,motionMs,surface.version,token,body,
    f.expectedVersion,epoch(f),bus.vehicleId,row?.token??null).first();
  return ack?.token??null;
 };
 async function sample(req,env,key,write){
  if(env?.XILE_DB!==db||typeof key!=='string'||!byRoute.has(key))return denied('invalid-service');
  const f=await readSceneFrame(req,env);
  if(!f.ok)return f;
  if(!allowed(f.actor))return denied('actor-not-authorized');
  return captureFrame(f,key,write);
 }
 async function captureFrame(f,key,write,verify){
  const current=scene(f,key);
  if(!current)return denied('vehicle-unavailable');
  const {bus}=current;
  const surface=await readSurface(f,bus.vehicleId);
  if(verify&&!await verify())return denied('scene-changed');
  const token=await seal(f,current,surface,write);
  if(!token)return denied('surface-unavailable');
  const row=await last(f,bus.vehicleId),old=row&&JSON.parse(row.body);
  const [clockRev,version,worldMs,motionMs,surfaceVersion]=stamp(f,surface);
  const fresh=row&&row.revision===clockRev&&row.world_version===version&&row.ground_revision===revision&&
   row.surface_version===surfaceVersion&&row.motion_ms===motionMs&&row.world_ms===worldMs&&
   old.route===key&&old.cycle===bus.cycle;
  // Reads can follow a committed door frame by one short simulation tick,
  // but must re-observe the same stationary bus, door, surface and version.
  const recent=!write&&old?.doorOpen===true&&row.revision===clockRev&&row.world_version===version&&
   row.ground_revision===revision&&row.surface_version===surfaceVersion&&row.world_ms<=worldMs&&
   motionMs>row.motion_ms&&motionMs-row.motion_ms<=100&&old.route===key&&old.cycle===bus.cycle&&
   old.atStop===bus.atStop&&old.doorX===bus.doorX&&old.doorY===bus.doorY&&old.x===bus.x&&old.y===bus.y;
  if(!write&&!fresh&&!recent)return denied('frame-expired');
  const safe=clear(f,current,surface);
  if(fresh||recent){
   if(old.surfaceToken!==token||old.safe!==safe||!await db.prepare(`SELECT 1 FROM society_world WHERE singleton=1 AND version=?
      AND EXISTS(SELECT 1 FROM world63_bus_vehicle_frames WHERE capture_id=?)`)
     .bind(version,row.capture_id).first())return denied('scene-changed');
   return {ok:true,id:row.capture_id,...old};
  }
  if(row&&(row.revision>clockRev||row.world_version>version||row.motion_ms>motionMs||
   row.world_ms>worldMs||row.revision===clockRev&&row.surface_version>surfaceVersion))return denied('frame-regressed');
  const dt=motionMs-row?.motion_ms;
  const continuous=row&&row.revision===clockRev&&row.ground_revision===revision&&dt>0&&dt<=200&&
   old.cycle===bus.cycle&&old.route===key&&old.vehicleId===bus.vehicleId;
  const speed=continuous?Math.hypot(bus.x-old.x,bus.y-old.y)/dt:null;
  const steady=safe&&continuous&&old.safe&&old.atStop===bus.atStop&&speed===0&&
   old.doorX===bus.doorX&&old.doorY===bus.doorY&&old.angle===bus.angle;
  const stillSince=steady?old.stillSince:motionMs;
  const doorOpen=!!steady&&motionMs-stillSince>=40;
  const body={surfaceToken:token,source:'committed-vehicle-frame',route:key,vehicleId:bus.vehicleId,cycle:bus.cycle,
   atStop:bus.atStop,nextStop:bus.nextStop,arrivalPhase:bus.arrivalPhase,
   x:bus.x,y:bus.y,angle:bus.angle,doorX:bus.doorX??null,doorY:bus.doorY??null,
   epoch:epoch(f),version,revision:clockRev,motionMs,worldMs,surfaceVersion,speed,safe,stillSince,doorOpen};
  const id=crypto.randomUUID();
  const saved=await db.prepare(`INSERT INTO world63_bus_vehicle_frames
    SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)
     AND EXISTS(SELECT 1 FROM world63_bus_surfaces WHERE token=?)
     AND (SELECT capture_id FROM world63_bus_vehicle_frames WHERE world_epoch=? AND vehicle_id=?) IS ?
    ON CONFLICT(world_epoch,vehicle_id) DO UPDATE SET
     revision=excluded.revision,world_version=excluded.world_version,world_ms=excluded.world_ms,
     motion_ms=excluded.motion_ms,surface_version=excluded.surface_version,ground_revision=excluded.ground_revision,
     capture_id=excluded.capture_id,body=excluded.body RETURNING capture_id`)
   .bind(epoch(f),bus.vehicleId,clockRev,version,worldMs,motionMs,surfaceVersion,revision,id,JSON.stringify(body),
    version,token,epoch(f),bus.vehicleId,row?.capture_id??null).first();
  return saved?{ok:true,id,...body}:denied('frame-race');
 }
 const invoke=write=>async(req,env,key)=>{
  try{return await sample(req,env,key,write)}catch{return denied('frame-unavailable')}
 };
 const read=invoke(false);
 const topology='apricot-city-v2/verified-frame/1';
 const active=(a)=>db.prepare(`SELECT r.* FROM world63_confirmed_bus_rides r
  JOIN world63_bus_motion m ON m.lease=r.lease_id AND m.receipt=r.boarding_receipt
  WHERE r.uid=? AND r.cid=? AND r.generation=? AND r.world_epoch=? AND r.topology_version=?
   AND r.delivered_motion_ms IS NULL AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)`)
  .bind(a.uid,a.cid,a.generation,a.worldEpoch,topology,a.expectedVersion).first();
 const privateAction=fn=>async(req,env,key,guard)=>{
  if(env?.XILE_DB!==db||ground(world)!==revision)return denied('invalid-scene');
  try{
   const a=await sessionActor(req,env);
   if(!a.ok)return a;
   if(!allowed(a))return denied('actor-not-authorized');
   if(!natural(a.clock.motionMs))return denied('motion-clock-required');
   if(world.currentMunicipalRoads&&!await world.currentMunicipalRoads({epoch:a.worldEpoch,worldVersion:a.expectedVersion,
    ...a.clock}))return denied('road-ground-changed');
   return await fn(req,env,a,key,guard);
  }catch{return denied('seat-operation-unavailable')}
 };
 const geometry=crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([topology,revision,apricotLines,apricotTiming])))
  .then(buffer=>Array.from(new Uint8Array(buffer),n=>n.toString(16).padStart(2,'0')).join(''));
 const frameOf=a=>({epoch:a.epoch,clock:a.clock,expectedVersion:a.expectedVersion,
  actor:{uid:a.uid,cid:a.cid,generation:a.generation}});
 // External obstacle queries may outlive the passenger session or the
 // motion clock revision. Re-read authority before committing player state.
 // Keep the SQL version/receipt conditions as the final write guard.
 async function stillCurrent(req,env,a){
  const next=await sessionActor(req,env);
  return next.ok&&next.uid===a.uid&&next.cid===a.cid&&next.generation===a.generation&&
   next.worldEpoch===a.worldEpoch&&next.expectedVersion===a.expectedVersion&&
   next.clock.protocol===a.clock.protocol&&next.clock.revision===a.clock.revision&&
   next.clock.rate===a.clock.rate&&!next.clock.paused&&next.clock.worldMs>=a.clock.worldMs&&
   next.clock.motionMs>=a.clock.motionMs&&next.clock.motionMs-a.clock.motionMs<=100&&
   ground(world)===revision
 }
 const clearPath=(req,env)=>async(a,from,to)=>{
  const f=frameOf(a),s=await readSurface(f,null);
  if(!exactSurface(f,s)||ground(world)!==revision)return false;
  const bodies=s.bodies.concat(tables.flatMap(table=>fleet(table,a.clock.motionMs,revision)).map(bodyOf));
  return !occupiedLanding(bodies,to.x,to.y)&&!pedestrianVehicleBlocked(bodies,from.x,from.y,to.x,to.y)&&stillCurrent(req,env,a);
 };
 const walk=op=>privateAction(async(req,env,a,intent)=>{
  const staticFirst=op==='place'?isolatedFirstPlacement(env):null;
  let exclusiveFirst=false;
  const clear=staticFirst?async(actor,from,to)=>{
   // This capability exists only inside the exclusive, closed single-role
   // owner. Its proof covers the birth footprint at ALL schedule phases;
   // no historical/completed dynamic frame is invented or reused.
   if(from.x!==to.x||from.y!==to.y||!await staticFirst(actor,from))return clearPath(req,env)(actor,from,to);
   const current=await sessionActor(req,env);
   if(!current.ok||current.uid!==actor.uid||current.cid!==actor.cid||current.generation!==actor.generation||
      current.worldEpoch!==actor.worldEpoch||current.expectedVersion!==actor.expectedVersion||
      current.clock.revision!==actor.clock.revision||current.clock.protocol!==actor.clock.protocol||
      current.clock.rate!==actor.clock.rate||current.clock.paused||current.clock.worldMs<actor.clock.worldMs||
      current.clock.motionMs<actor.clock.motionMs||ground(world)!==revision)return false;
   if(Math.abs(current.clock.worldMs-actor.clock.worldMs-
     (current.clock.motionMs-actor.clock.motionMs)*current.clock.rate)>current.clock.rate+1)return false;
   exclusiveFirst=true;
   return true;
  }:clearPath(req,env);
  const motion=streetMotion({db,world,digest:await geometry,clearPath:clear,exclusiveFirst:()=>exclusiveFirst});
  return motion[op](db,a,intent);
 });
 const board=privateAction(async(req,env,a,key,guard)=>{
  if(!byRoute.has(key))return denied('invalid-service');
  const current=await active(a);
  if(current)return current.route_key===key?{ok:true,leaseId:current.lease_id,replay:true}:denied('already-riding');
  const event=await read(req,env,key);
  if(!event.ok||!event.doorOpen||event.version!==a.expectedVersion||event.epoch!==a.worldEpoch||
   event.revision!==a.clock.revision||event.motionMs>a.clock.motionMs||a.clock.motionMs-event.motionMs>100)
   return denied('not-at-open-door');
  const {table,run}=byRoute.get(key);
  const next=table.runs[table.runs.indexOf(run)+1];
  // Until an alight-only dwell is certified, never sell or assign a ride
  // that would depend on a terminal's return service for its release.
  if(!next||next.dir!==run.dir)return denied('terminal-unavailable');
  const row=await db.prepare(`SELECT * FROM world63_bus_motion WHERE uid=? AND cid=? AND generation=?
   AND world_epoch=? AND seq>0 AND revision=? AND lease IS NULL`)
   .bind(a.uid,a.cid,a.generation,a.worldEpoch,a.clock.revision).first();
  const point=table.points.get(run.from),end=table.points.get(run.to);
  if(!row||row.topology!==await geometry||row.motion_ms>event.motionMs||row.world_ms>event.worldMs||Math.hypot(row.x-point.x,row.y-point.y)>12)
   return denied('verified-foot-required');
  if(guard!==undefined&&(row.seq!==guard||!await db.prepare('SELECT 1 FROM world63_bus_wait WHERE receipt=? AND route=?')
    .bind(row.receipt,key).first()))return denied('waiting-intent-changed');
  const frame=frameOf(a);
  const surface=await readSurface(frame,event.vehicleId);
  const live=scene(frame,key);
  if(!live||await seal(frame,live,surface,false)!==event.surfaceToken||!clear(frame,live,surface,row))
   return denied('no-safe-door-path');
  if(!await stillCurrent(req,env,a))return denied('scene-changed');
  const leaseId=crypto.randomUUID();
  const ok=await db.prepare(`INSERT INTO world63_confirmed_bus_rides
   (lease_id,boarding_receipt,uid,cid,generation,world_epoch,topology_version,geometry_digest,route_key,
    vehicle_id,seat_id,cycle,from_stop,to_stop,boarded_world_ms,boarded_motion_ms,arrival_phase,
    curb_x,curb_y,foot_receipt,clock_revision)
   SELECT ?,?,?,?,?,?,?,?,?,?,s.value,?,?,?,?,?,?,?,?,?,?
    FROM world63_bus_surfaces v,json_each(v.body,'$.inventory.seats') s
    WHERE v.token=? AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)
    AND EXISTS(SELECT 1 FROM world63_bus_vehicle_frames WHERE capture_id=?)
    AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides WHERE world_epoch=? AND vehicle_id=?
     AND seat_id=s.value AND delivered_motion_ms IS NULL) ORDER BY s.key LIMIT 1
   ON CONFLICT DO NOTHING RETURNING lease_id`).bind(
    leaseId,crypto.randomUUID(),a.uid,a.cid,a.generation,a.worldEpoch,topology,row.topology,key,
    event.vehicleId,event.cycle,run.from,run.to,event.worldMs,event.motionMs,event.arrivalPhase,
    end.x,end.y,row.receipt,event.revision,event.surfaceToken,event.version,event.id,
    a.worldEpoch,event.vehicleId).first();
  return ok?{ok:true,leaseId,replay:false}:denied('stale-frame-or-full');
 });
 const resume=privateAction(async(req,env,a)=>{
  const held=await active(a);
  if(!held)return {ok:true,state:'none'};
  const record=byRoute.get(held.route_key);
  if(!record||held.geometry_digest!==await geometry||held.clock_revision!==a.clock.revision||held.boarded_motion_ms>a.clock.motionMs)
   return denied('seat-revalidation-required');
  const {table,run}=record;
  const origin=fleet(table,held.boarded_motion_ms,revision).find(b=>b.vehicleId===held.vehicle_id);
  if(!origin?.stopped||origin.cycle!==held.cycle||origin.route!==held.route_key||
   origin.arrivalPhase!==held.arrival_phase||origin.atStop!==held.from_stop||origin.nextStop!==held.to_stop)
   return denied('seat-revalidation-required');
  const id={ok:true,leaseId:held.lease_id,vehicleId:held.vehicle_id,cycle:held.cycle,
   route:held.route_key,from:held.from_stop,to:held.to_stop};
  if(a.clock.motionMs<held.arrival_phase){
   const pose=fleet(table,a.clock.motionMs,revision).find(b=>b.vehicleId===held.vehicle_id);
   if(!pose||pose.cycle!==held.cycle||pose.route!==held.route_key)return denied('vehicle-changed');
   return {...id,state:'riding',x:pose.x,y:pose.y};
  }
  return {...id,state:'awaiting-exit'};
 });
 async function recover(req,env,a,held,record){
  const window=await db.prepare('SELECT * FROM world63_bus_arrival_windows WHERE lease_id=?')
   .bind(held.lease_id).first();
  if(!window||window.ground_revision!==revision||window.opened_motion_ms> a.clock.motionMs||
    window.opened_world_ms>a.clock.worldMs||window.opened_motion_ms<held.arrival_phase)
   return denied('exit-not-clear');
  const {table}=record,point=table.points.get(held.to_stop);
  if(!point||point.x!==held.curb_x||point.y!==held.curb_y||blocker('street',point.x,point.y,world,true))
   return denied('stale-landing');
  const f=frameOf(a),s=await readSurface(f,null);
  const probe={bus:{vehicleId:'landing:'+held.lease_id,route:held.route_key,cycle:held.cycle},dwell:false};
  const token=await seal(f,probe,s,true);
  if(!token)return denied('surface-unavailable');
  const bodies=s.bodies.concat(tables.flatMap(t=>fleet(t,a.clock.motionMs,revision)).map(bodyOf));
  const tiles=new Map();
  for(const x of [-320,0,320])for(const y of [-320,0,320]){
   const tile=world.at(point.x+x,point.y+y);
   if(!tile)return denied('invalid-ground');
   tiles.set(tile.key,tile);
  }
  const traffic=[...tiles.values()].flatMap(tile=>flows(tile,a.clock.motionMs));
  const lanes=createRoadClearance()(traffic,bodies,a.clock.motionMs,bodyOf,null,world);
  if(occupiedLanding(bodies.concat(lanes.map(bodyOf)),point.x,point.y))return denied('occupied-landing');
  if(!await stillCurrent(req,env,a))return denied('scene-changed');
  const released=await db.prepare(`UPDATE world63_confirmed_bus_rides SET delivered_world_ms=?,delivered_motion_ms=?
   WHERE lease_id=? AND delivered_motion_ms IS NULL
   AND EXISTS(SELECT 1 FROM world63_bus_arrival_windows WHERE lease_id=? AND frame=?)
   AND EXISTS(SELECT 1 FROM world63_bus_surfaces WHERE token=?)
   AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)
   AND NOT EXISTS(SELECT 1 FROM world63_bus_motion WHERE world_epoch=? AND lease IS NULL
    AND abs(x-?)<=16.5 AND abs(y-?)<=16.5) RETURNING lease_id`)
   .bind(a.clock.worldMs,a.clock.motionMs,held.lease_id,held.lease_id,window.frame,token,
    a.expectedVersion,a.worldEpoch,point.x,point.y).first();
  return released?{ok:true,state:'arrived',stop:held.to_stop,recovered:true}:denied('stale-exit');
 }
 // The unique active seat spans cycles. A subsequent service at this
 // stop is usable only if the original vehicle physically returns on the
 // same directed segment and has completed the intervening laps.
 function returned(row,event,table){
  const laps=event.cycle-row.cycle;
  return event.vehicleId===row.vehicle_id&&natural(laps)&&
   event.motionMs>=row.arrival_phase+laps*table.policy.period;
 }
 const release=privateAction(async(req,env,a)=>{
  const held=await active(a);
  if(!held)return denied('no-lease');
  const record=byRoute.get(held.route_key);
  if(!record||held.geometry_digest!==await geometry||held.clock_revision!==a.clock.revision||a.clock.motionMs<held.arrival_phase)
   return denied('not-arrived');
  const {table,run}=record;
  const key=table.runs[table.runs.indexOf(run)+1]?.r.key;
  const event=await read(req,env,key);
  if(!event.ok||!event.doorOpen||event.epoch!==a.worldEpoch||event.version!==a.expectedVersion||
    event.revision!==a.clock.revision||!returned(held,event,table)||
    event.atStop!==held.to_stop||event.motionMs<held.arrival_phase)return recover(req,env,a,held,record);
  // Match the recovery path's two 8.25-unit footprints. A pedestrian can
  // occupy the landing after the door frame and before this atomic write.
  if(!await stillCurrent(req,env,a))return denied('scene-changed');
  const done=await db.prepare(`UPDATE world63_confirmed_bus_rides SET delivered_world_ms=?,delivered_motion_ms=?
   WHERE lease_id=? AND delivered_motion_ms IS NULL AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)
   AND EXISTS(SELECT 1 FROM world63_bus_surfaces WHERE token=?)
   AND EXISTS(SELECT 1 FROM world63_bus_vehicle_frames WHERE capture_id=?)
   AND NOT EXISTS(SELECT 1 FROM world63_bus_motion WHERE world_epoch=? AND lease IS NULL
    AND abs(x-?)<=16.5 AND abs(y-?)<=16.5) RETURNING lease_id`)
   .bind(event.worldMs,event.motionMs,held.lease_id,event.version,event.surfaceToken,event.id,
    a.worldEpoch,held.curb_x,held.curb_y).first();
  return done?{ok:true,state:'arrived',stop:held.to_stop}:denied('stale-exit');
 });
 const status=privateAction(async(req,env,a)=>{
  const row=await db.prepare(`SELECT m.x,m.y,m.seq,m.lease,w.route FROM world63_bus_motion m
    LEFT JOIN world63_bus_wait w ON w.receipt=m.receipt
    WHERE m.uid=? AND m.cid=? AND m.generation=? AND m.world_epoch=? AND m.topology=? AND m.revision=?
    AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)`)
   .bind(a.uid,a.cid,a.generation,a.worldEpoch,await geometry,a.clock.revision,a.expectedVersion).first();
  if(!row)return denied('position-not-established');
  if(row.lease){
   const seat=await resume(req,env);
   return seat.ok&&seat.leaseId===row.lease?seat:denied('seat-revalidation-required');
  }
  const run=byRoute.get(row.route)?.run;
  if(row.route&&!run)return denied('service-changed');
  return {ok:true,state:run?'waiting':'walking',x:row.x,y:row.y,seq:row.seq,
   ...(run?{route:row.route,from:run.from,to:run.to}:{})};
 });
 const wait=privateAction(async(req,env,a,{route,sequence})=>{
  const info=byRoute.get(route);
  if(!info||!natural(sequence))return denied('invalid-service');
  const {table,run}=info,next=table.runs[table.runs.indexOf(run)+1];
  if(!next||next.dir!==run.dir)return denied('terminal-unavailable');
  const motion=streetMotion({db,world,digest:await geometry,clearPath:clearPath(req,env)});
  const row=await motion.foot(a),target=table.points.get(run.from);
  if(!row||!row.seq||row.seq+1!==sequence||!target)return denied('stale-approach');
  const distance=Math.hypot(row.x-target.x,row.y-target.y);
  if(distance>12||a.clock.motionMs-row.motion_ms<Math.ceil(340*distance/12)||
    a.clock.worldMs<row.world_ms)return denied('not-at-platform');
  const steps=Math.max(1,Math.ceil(distance));
  for(let n=0;n<=steps;n++){
   const x=row.x+(target.x-row.x)*n/steps,y=row.y+(target.y-row.y)*n/steps,tile=world.at(x,y);
   if(!tile||tile.lake||tile.network?.tunnel||blocker('street',x,y,world,true)||
      pedestrianRoadPlace(tile,x,y)==='road')return denied('unsafe-platform');
  }
  if(!await clearPath(req,env)(a,row,target))return denied('obstructed-platform');
  const receipt=crypto.randomUUID();
  const saved=await db.prepare(`INSERT INTO world63_bus_wait(prior,receipt,route,x,y,motion_ms,world_ms)
   SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)
   AND EXISTS(SELECT 1 FROM world63_bus_motion WHERE receipt=? AND lease IS NULL) RETURNING route`)
   .bind(row.receipt,receipt,route,target.x,target.y,a.clock.motionMs,a.clock.worldMs,a.expectedVersion,row.receipt).first();
  return saved?{ok:true,state:'waiting',from:run.from,to:run.to,route,seq:sequence,x:target.x,y:target.y}:denied('step-race');
 });
 const tick=async(req,env,boardNow=null)=>{
  const state=await status(req,env);
  if(!state.ok)return state;
  if(boardNow&&state.state==='waiting'&&(boardNow.route!==state.route||boardNow.sequence!==state.seq))return denied('waiting-intent-changed');
  if(state.state==='waiting'){
   const frame=await invoke(true)(req,env,state.route);
   if(!frame.ok&&frame.code!=='vehicle-unavailable')return frame;
   if(!boardNow||!frame.doorOpen)return {...state,doorOpen:!!frame.doorOpen};
   const result=await board(req,env,state.route,state.seq);
   return result.ok?status(req,env):result;
  }
  if(state.state!=='awaiting-exit')return state;
  const {table,run}=byRoute.get(state.route);
  const next=table.runs[table.runs.indexOf(run)+1];
  const frame=await invoke(true)(req,env,next.r.key);
  const result=await release(req,env);
  if(!result.ok&&(!frame.ok||!frame.doorOpen))return state;
  return result.ok?{...await status(req,env),stop:result.stop}:result;
 };
 // Run from the private serial world owner only. No session retention, fare,
 // boarding or player mutation. Never reconstruct a missed historical frame.
 let observing=false;
 async function observeArrivals(env){
  if(env?.XILE_DB!==db||observing)return denied('owner-unavailable');
  observing=true;
  try{
   const clock=await readClock(env);
   if(clock.paused||clock.protocol!==dualPhaseV1||!natural(clock.revision)||!natural(clock.motionMs))
    return denied('motion-unavailable');
   const start=await readWorld63Epoch(db);
   if(!start)return denied('epoch-required');
   const id=start.request_id+':'+start.world_ms;
   const head=await db.prepare("SELECT version,json_extract(body,'$.now') AS processed FROM society_world WHERE singleton=1").first();
   if(!natural(head?.version)||!head.version||!natural(head.processed)||head.processed>clock.worldMs)
    return denied('world-unavailable');
   const {results}=await db.prepare(`SELECT DISTINCT r.route_key,r.vehicle_id,r.cycle,r.to_stop,r.arrival_phase
    FROM world63_confirmed_bus_rides r JOIN world63_bus_board_evidence b ON b.lease_id=r.lease_id
    JOIN world63_bus_motion m ON m.lease=r.lease_id AND m.receipt=r.boarding_receipt
    LEFT JOIN world63_bus_arrival_windows w ON w.lease_id=r.lease_id
    WHERE r.world_epoch=? AND r.clock_revision=? AND r.geometry_digest=? AND r.topology_version=?
     AND r.arrival_phase<=? AND r.delivered_motion_ms IS NULL AND w.lease_id IS NULL
     AND (? IS NULL OR (r.uid=? AND r.cid=? AND r.generation=? AND EXISTS(
      SELECT 1 FROM society_entities p WHERE p.kind='people' AND p.entity_id=r.uid
       AND p.revision<=? AND json_type(p.body,'$.cid')='text' AND json_extract(p.body,'$.cid')=r.cid
       AND COALESCE(json_type(p.body,'$.generation'),'null') IN ('null','integer','real')
       AND COALESCE(json_extract(p.body,'$.generation'),1)=r.generation
       AND COALESCE(json_type(p.body,'$.deceased'),'null')<>'true'
       AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased')))`)
    .bind(id,clock.revision,await geometry,topology,clock.motionMs,only?.uid??null,
     only?.uid??null,only?.cid??null,only?.generation??null,head.version).all();
   const f=Object.freeze({ok:true,epoch:Object.freeze({id:start.request_id,at:start.world_ms}),
    clock:Object.freeze(clock),expectedVersion:head.version});
   let sampled=0,opened=0;
   for(const row of results){
    const info=byRoute.get(row.route_key);
    if(!info)continue;
    const {table,run}=info,next=table.runs[table.runs.indexOf(run)+1];
    if(!next||next.dir!==run.dir||next.from!==row.to_stop)continue;
    const key=next.r.key,current=scene(f,key);
    if(!current?.dwell||!returned(row,{...current.bus,motionMs:clock.motionMs},table))continue;
    const event=await captureFrame(f,key,true,async()=>{
     const end=await readWorld63Epoch(db),now=await readClock(env);
     return end?.request_id===start.request_id&&end.world_ms===start.world_ms&&!now.paused&&
      now.protocol===clock.protocol&&now.revision===clock.revision&&now.rate===clock.rate&&
      now.worldMs>=clock.worldMs&&now.motionMs>=clock.motionMs&&now.motionMs-clock.motionMs<=100;
    });
    if(!event.ok)return event;
    sampled++;
    if(!event.doorOpen)continue;
    if(event.cycle>row.cycle){
     // Original SQL trigger covers the booked cycle only. Bind the later
     // observation to the persisted capture and current surface in one write.
     await db.prepare(`INSERT INTO world63_bus_arrival_windows
      SELECT r.lease_id,f.capture_id,s.token,f.motion_ms,f.world_ms,f.ground_revision
      FROM world63_confirmed_bus_rides r
      JOIN world63_bus_motion m ON m.lease=r.lease_id AND m.receipt=r.boarding_receipt
      JOIN world63_bus_board_evidence b ON b.lease_id=r.lease_id
      JOIN world63_bus_vehicle_frames f ON f.world_epoch=r.world_epoch AND f.vehicle_id=r.vehicle_id
      JOIN world63_bus_surfaces s ON s.token=json_extract(f.body,'$.surfaceToken')
      WHERE r.delivered_motion_ms IS NULL AND r.world_epoch=? AND r.vehicle_id=? AND r.route_key=?
       AND r.cycle=? AND r.arrival_phase=? AND r.geometry_digest=? AND r.topology_version=?
       AND r.clock_revision=f.revision AND r.to_stop=json_extract(f.body,'$.atStop')
       AND f.capture_id=? AND s.token=? AND json_extract(f.body,'$.doorOpen')=1
       AND json_extract(f.body,'$.safe')=1 AND json_extract(f.body,'$.route')=?
       AND f.world_version=(SELECT version FROM society_world WHERE singleton=1)
      ON CONFLICT(lease_id) DO NOTHING`)
      .bind(id,row.vehicle_id,row.route_key,row.cycle,row.arrival_phase,await geometry,topology,
       event.id,event.surfaceToken,key).run();
    }
    opened++;
   }
   return {ok:true,sampled,opened};
  }catch{return denied('observer-unavailable')}
  finally{observing=false}
 }
 // Private same-run readout using the owner's actual current committed frame.
 // No public route, capacity write, seat allocation or fare action added.
 const passengerLoad=privateAction(async(req,env,a,key)=>{
  const event=await read(req,env,key);
  if(!event.ok||event.epoch!==a.worldEpoch||event.version!==a.expectedVersion||
     event.revision!==a.clock.revision||event.motionMs>a.clock.motionMs||a.clock.motionMs-event.motionMs>100||
     event.worldMs>a.clock.worldMs)return denied('frame-expired');
  const load=await readConfirmedPassengerLoad(db,{epoch:event.epoch,vehicleId:event.vehicleId,route:event.route,
   cycle:event.cycle,captureId:event.id,surfaceToken:event.surfaceToken,geometryDigest:await geometry,
   worldVersion:event.version,revision:event.revision,groundRevision:revision,surfaceVersion:event.surfaceVersion,
   motionMs:event.motionMs,worldMs:event.worldMs});
  if(!await stillCurrent(req,env,a))return denied('scene-changed');
  return load;
 });
 return Object.freeze({observeArrivals,capture:invoke(true),read,board,resume,release,status,wait,tick,passengerLoad,place:walk('place'),step:walk('step')});
}
