// Workload for the private simulation owner. Never import this into browser code.
// R357 routes are independent of retired apricot-north-bus:06 geometry.
import {surveyLine,fleet} from '../../site/city2d-apricot-network.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {blocker} from '../../site/city2d-geometry.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {flows,createRoadClearance,stationaryRoadOverlap,roadVehicleFootprint,
 streetBusStandingPoint,visibleStreetBusBoarding} from '../../site/city2d-traffic.js';
import {readSceneFrame} from './world63-scene-authority.mjs';

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const validBody=b=>b&&[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&
 Math.abs(b.c*b.c+b.s*b.s-1)<.0001&&b.halfLength>0&&b.halfWidth>0;
const bodyOf=v=>({...roadVehicleFootprint(v),kind:v.bus?'bus':'car',level:'surface',route:v.route});
const ground=w=>w.busGroundRevision?.()??0;
const epoch=f=>f.epoch.id+':'+f.epoch.at;
const denied=code=>({ok:false,code});
const stamp=(f,surface)=>[f.clock.revision,f.expectedVersion,f.clock.worldMs,f.clock.motionMs,surface.version];
function exactSurface(f,s){
 return s?.complete===true&&s.epoch===epoch(f)&&s.revision===f.clock.revision&&s.worldVersion===f.expectedVersion&&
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
export function serverCityFleet({world,db,numbers,readSurface}){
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
 function clear(f,{bus,all,dwell,point},surface){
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
  return visibleStreetBusBoarding(bus,bus,point.x,point.y,{
   walkable:(x,y)=>!blocker('street',x,y,world,true),bodies:bodies.concat(lane)});
 }
 async function sample(req,env,key,write){
  if(env?.XILE_DB!==db||typeof key!=='string'||!byRoute.has(key))return denied('invalid-service');
  const f=await readSceneFrame(req,env);
  if(!f.ok)return f;
  const current=scene(f,key);
  if(!current)return denied('vehicle-unavailable');
  const {bus}=current;
  const surface=await readSurface(f,bus.vehicleId);
  if(!exactSurface(f,surface)||ground(world)!==revision)return denied('surface-unavailable');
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
   if(old.safe!==safe||!await db.prepare(`SELECT 1 FROM society_world WHERE singleton=1 AND version=?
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
  const body={source:'committed-vehicle-frame',route:key,vehicleId:bus.vehicleId,cycle:bus.cycle,
   atStop:bus.atStop,nextStop:bus.nextStop,arrivalPhase:bus.arrivalPhase,
   x:bus.x,y:bus.y,angle:bus.angle,doorX:bus.doorX??null,doorY:bus.doorY??null,
   epoch:epoch(f),version,revision:clockRev,motionMs,worldMs,surfaceVersion,speed,safe,stillSince,doorOpen};
  const id=crypto.randomUUID();
  const saved=await db.prepare(`INSERT INTO world63_bus_vehicle_frames
    SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)
     AND (SELECT capture_id FROM world63_bus_vehicle_frames WHERE world_epoch=? AND vehicle_id=?) IS ?
    ON CONFLICT(world_epoch,vehicle_id) DO UPDATE SET
     revision=excluded.revision,world_version=excluded.world_version,world_ms=excluded.world_ms,
     motion_ms=excluded.motion_ms,surface_version=excluded.surface_version,ground_revision=excluded.ground_revision,
     capture_id=excluded.capture_id,body=excluded.body RETURNING capture_id`)
   .bind(epoch(f),bus.vehicleId,clockRev,version,worldMs,motionMs,surfaceVersion,revision,id,JSON.stringify(body),
    version,epoch(f),bus.vehicleId,row?.capture_id??null).first();
  return saved?{ok:true,id,...body}:denied('frame-race');
 }
 const invoke=write=>async(req,env,key)=>{
  try{return await sample(req,env,key,write)}catch{return denied('frame-unavailable')}
 };
 return Object.freeze({capture:invoke(true),read:invoke(false)});
}
