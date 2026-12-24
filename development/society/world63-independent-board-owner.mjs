// Same-writer isolated seat admission. No fare, public data, automatic
// alighting, lake, or history reconstruction. The clock accepts ONLY this
// explicit new lease proof while riding.
import {withIndependentWait,prepareIndependentWait,independentWaitSessionToken,parseIndependentWaitIntent} from './world63-independent-wait-owner.mjs';
import {declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {isolatedD1ClockAuthority} from './world63-isolated-independent-clock.mjs';
import {regionalMotionPath} from './world63-regional-motion-owner.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {hash} from './worker.mjs';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {fleet} from '../../site/city2d-apricot-network.js';
import {blocker} from '../../site/city2d-geometry.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {flows,createRoadClearance,stationaryRoadOverlap,roadVehicleFootprint,streetBusStandingPoint,visibleStreetBusBoarding} from '../../site/city2d-traffic.js';
import {citySeatInventory} from './world63-bus-inventory.mjs';

const nat=n=>Number.isSafeInteger(n)&&n>=0;
const reply=(data,status=data.ok?200:409)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const fail=code=>reply({ok:false,code});
const topology='apricot-city-v2/verified-frame/1';
const wall="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
const epochSQL=`SELECT request_id||':'||world_ms AS epoch,command FROM society_receipts
 WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
 OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const emptyCivic=`COALESCE(json_type(w.body,'$.couriers'),'array')='array' AND COALESCE(json_array_length(w.body,'$.couriers'),0)=0
 AND COALESCE(json_type(w.body,'$.assemblies'),'array')='array' AND COALESCE(json_array_length(w.body,'$.assemblies'),0)=0`;
const coverage={vehicles:true,parked:true,pedestrians:true,closures:true};
const bodyOf=v=>({...roadVehicleFootprint(v),kind:v.bus?'bus':'car',level:'surface',route:v.route});
export function observeIndependentStoppedDoor(g,run,from,c,{vehicleId=null,inventoryRequired=true}={}){
 const {table,world}=g,all=fleet(table,c.motionMs,world.busGroundRevision()),bus=all.find(b=>b.route===run.r.key&&(!vehicleId||b.vehicleId===vehicleId));
 if(!bus||!nat(bus.cycle)||!bus.stopped||bus.atStop!==run.from||bus.nextStop!==run.to||bus.alightOnly||bus.layover)return null;
 const base=bus.arrivalPhase-run.arrival;
 if(c.motionMs<base+run.open||c.motionMs>=base+run.close||!streetBusAccess(bus))return null;
 const point=table.points.get(run.from),standing=streetBusStandingPoint(bus);
 if(!point||!standing||Math.hypot(point.x-standing.x,point.y-standing.y)>.001||from.x!==point.x||from.y!==point.y)return null;
 const own=bodyOf(bus),others=all.filter(b=>b!==bus).map(bodyOf);
 if(!clearDriveHull(world,[own.halfLength,own.halfWidth],bus.x,bus.y,bus.angle)||
   others.some(b=>stationaryRoadOverlap(own,b)))return null;
 const tiles=new Map();
 for(const dx of [-320,0,320])for(const dy of [-320,0,320]){
  const tile=world.at(bus.x+dx,bus.y+dy);if(!tile)return null;tiles.set(tile.key,tile)
 }
 const nominal=[...tiles.values()].flatMap(tile=>flows(tile,c.motionMs)),body=[own,...others];
 const corrected=createRoadClearance()(nominal,body,c.motionMs,bodyOf,null,world).map(bodyOf);
 const lanes=nominal.map(bodyOf).concat(corrected);
 if(!body.concat(lanes).every(b=>[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&b.halfLength>0&&b.halfWidth>0)||
   lanes.some(b=>stationaryRoadOverlap(own,b))||
   !visibleStreetBusBoarding(bus,bus,from.x,from.y,{walkable:(x,y)=>!blocker('street',x,y,world,true),bodies:body.concat(lanes)}))return null;
 // The closed immutable roster is checked before each operation; no
 // external players or active seats exist at this stage. Scheduled NPC seats
 // still come from the actual fleet's published inventory function.
 const inventory=citySeatInventory(table,run,bus,{coverage,occupiedSeats:[]});
 if(inventoryRequired&&!inventory?.seats?.length)return null;
 const pose=JSON.stringify([bus.vehicleId,bus.cycle,bus.route,bus.atStop,bus.nextStop,bus.arrivalPhase,bus.x,bus.y,bus.angle,bus.doorX,bus.doorY]);
 return {bus,pose,inventory};
}
const guard=`FROM wall CROSS JOIN e
 JOIN society_world w ON w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=? AND json_extract(w.body,'$.works') IS ?
 JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=? AND i.uid=? AND i.cid=? AND i.generation=?
 JOIN society_entities person ON person.kind='people' AND person.entity_id=i.uid AND person.body=? AND person.revision<=w.version
 JOIN sessions s ON s.user_id=i.uid AND s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 JOIN world63_bus_motion m ON m.uid=i.uid AND m.cid=i.cid AND m.generation=i.generation AND m.world_epoch=e.epoch
 JOIN world63_bus_wait q ON q.receipt=m.receipt AND q.route=?
 WHERE e.epoch=? AND e.command='initial-national-world' AND ${emptyCivic}
 AND wall.at BETWEEN ? AND ? AND m.lease IS NULL AND m.topology=? AND m.revision=? AND m.receipt=?
 AND m.seq=? AND m.x=? AND m.y=? AND m.motion_ms=? AND m.world_ms=?
 AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins)
 AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL)
 AND EXISTS(SELECT 1 FROM isolated_clock_physical_sample s JOIN isolated_clock_anchor a ON a.singleton=1
  AND s.domain=a.domain AND s.epoch=a.epoch AND s.revision=a.revision
  WHERE s.singleton=1 AND s.sample_id=? AND s.domain=? AND s.epoch=? AND s.revision=? AND s.wall_ms=?
  AND s.motion_ms=? AND s.world_ms=? AND s.motion_ms=a.anchor_motion_ms+s.wall_ms-a.anchor_wall_ms
  AND s.world_ms=a.anchor_world_ms+CAST((s.wall_ms-a.anchor_wall_ms)*a.rate AS INTEGER))`;
const guardArgs=(a,session,f,route,c)=>[f.version,f.processed,f.works,a.domain,a.uid,a.cid,a.generation,f.person,session,route,f.epoch,
 c.serverMs,c.serverMs+100,f.topology,f.revision,f.receipt,f.seq,f.x,f.y,f.motion_ms,f.world_ms,
 c.d1Proof.sampleId,c.d1Proof.domain,c.d1Proof.epoch,c.revision,c.serverMs,c.motionMs,c.worldMs];
function scoped(frame,a,from){
 return frame?.ok&&frame.d1Proof&&frame.d1Proof.domain===a.domain&&frame.d1Proof.epoch===from.epoch&&
 frame.revision===from.revision&&frame.worldMs>=from.processed&&frame.motionMs>=from.motion_ms&&frame.worldMs>=from.world_ms
}
const placeholders=n=>Array(n).fill('?').join(',');
async function capture(db,a,session,f,run,c,o){
 const obs=crypto.randomUUID(),values=[obs,a.domain,a.uid,a.cid,a.generation,f.epoch,f.topology,c.revision,f.version,
  f.receipt,f.seq,run.r.key,o.bus.vehicleId,o.bus.cycle,o.pose,c.motionMs,c.worldMs,c.d1Proof.sampleId,c.serverMs];
 return db.prepare(`WITH wall AS MATERIALIZED(SELECT ${wall} AS at),e AS (${epochSQL})
 INSERT INTO isolated_board_observations SELECT ${placeholders(values.length)},wall.at ${guard} RETURNING observation,motion_ms`)
  .bind(...values,...guardArgs(a,session,f,run.r.key,c)).first()
}
async function board(db,a,session,f,run,c,o,first,c0,g){
 const {bus,inventory}=o,lease=crypto.randomUUID(),receipt=crypto.randomUUID(),frame=crypto.randomUUID(),surface=crypto.randomUUID();
 const end=g.table.points.get(run.to);if(!end||!inventory.seats.length)return null;
 const surfaceBody=JSON.stringify({route:run.r.key,cycle:bus.cycle,coverage,bodies:[],inventory});
 const frameBody=JSON.stringify({surfaceToken:surface,source:'committed-vehicle-frame',route:run.r.key,vehicleId:bus.vehicleId,
  cycle:bus.cycle,atStop:bus.atStop,nextStop:bus.nextStop,arrivalPhase:bus.arrivalPhase,x:bus.x,y:bus.y,angle:bus.angle,
  doorX:bus.doorX,doorY:bus.doorY,epoch:f.epoch,version:f.version,revision:c.revision,motionMs:c.motionMs,worldMs:c.worldMs,
  surfaceVersion:c.serverMs,speed:0,safe:true,stillSince:c0.motionMs,doorOpen:true});
 const values=[lease,receipt,a.domain,a.uid,a.cid,a.generation,f.epoch,f.topology,c.revision,f.version,f.receipt,f.seq+1,
  run.r.key,bus.vehicleId,bus.cycle,inventory.seats[0],run.from,run.to,bus.arrivalPhase,end.x,end.y,first.observation,
  frame,surface,g.world.busGroundRevision(),frameBody,surfaceBody,c.motionMs,c.worldMs,c.d1Proof.sampleId,c.serverMs];
 return db.prepare(`WITH wall AS MATERIALIZED(SELECT ${wall} AS at),e AS (${epochSQL})
 INSERT INTO isolated_independent_board_receipts SELECT ${placeholders(values.length)},wall.at ${guard}
 AND EXISTS(SELECT 1 FROM isolated_board_observations o WHERE o.observation=? AND o.domain=i.domain AND o.uid=i.uid AND o.cid=i.cid
  AND o.generation=i.generation AND o.epoch=e.epoch AND o.topology=m.topology AND o.revision=m.revision AND o.world_version=w.version
  AND o.foot_receipt=m.receipt AND o.foot_seq=m.seq AND o.route=q.route AND o.vehicle=? AND o.cycle=? AND o.pose=?
  AND o.sample_id=? AND o.motion_ms=? AND o.world_ms=? AND o.sampled_server_ms=?
  AND ?-o.motion_ms BETWEEN 40 AND 100 AND ?-o.sampled_server_ms BETWEEN 40 AND 100)
 RETURNING lease_id,seat,vehicle,cycle,route,seq`)
  .bind(...values,...guardArgs(a,session,f,run.r.key,c),first.observation,bus.vehicleId,bus.cycle,o.pose,c0.d1Proof.sampleId,
   c0.motionMs,c0.worldMs,c0.serverMs,c.motionMs,c.serverMs).first()
}
export const withIndependentBoard=(Base=withIndependentWait())=>class IndependentBoardOwner extends Base{
 async boardIndependent(req,intent){
  const raw=independentWaitSessionToken(req);if(!raw)return fail('isolated-board-session-required');
  return this.boardIndependentSession(await hash(raw),intent)
 }
 // Server-local admission for a durable, explicitly requested boarding
 // intent. Every observation/commit still checks the actual current D1
 // session by its hash and expiry; no raw session credential is retained.
 async boardIndependentSession(session,intent){
  if(!/^[0-9a-f]{64}$/.test(session)||!await this.init()||this.controller?.lakeTask||this.controller?.lakeRequest)return fail('isolated-owner-in-use');
  const a=this.a,db=this.outer.WORLD63_PRIVATE_SIM_DB,registry=this.outer.WORLD63_ISOLATED_SCENE_DB;
  const [from,roads,manifest,held]=await Promise.all([prepareIndependentWait(db,a,session),readMunicipalRoadGround(db),
   registry.prepare(`SELECT roster,(SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN
    ('isolated_scene_manifest_update','isolated_scene_manifest_delete')) AS immutable
    FROM isolated_scene_manifest WHERE singleton=1 AND domain=? AND owner_id='apricot-north-exclusive-v1'`).bind(a.domain).first(),
   db.prepare(`SELECT b.* FROM isolated_independent_board_receipts b JOIN world63_bus_motion m
    ON m.lease=b.lease_id AND m.receipt=b.boarding_receipt AND m.uid=b.uid AND m.cid=b.cid AND m.generation=b.generation
    JOIN world63_confirmed_bus_rides r ON r.lease_id=b.lease_id AND r.delivered_motion_ms IS NULL AND r.seat_id=b.seat
    JOIN sessions s ON s.user_id=b.uid AND s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE b.domain=? AND b.uid=? AND b.cid=? AND b.generation=?`).bind(session,a.domain,a.uid,a.cid,a.generation).first()]);
  if(held){
   if(intent.route!==held.route||intent.sequence!==held.seq-1)return fail('isolated-board-already-riding');
   // Current clock itself insists on this exact new lease proof.
   const clock=await this.outer.WORLD_CLOCK.fetch(new Request('https://isolated-motion.internal/api/world/clock'));
   if(!clock.ok)return fail('isolated-board-clock-unavailable');
   const r=await clock.json(),status={ok:true,state:r.motionMs<held.arrival_phase?'riding':'awaiting-exit',leaseId:held.lease_id,seatId:held.seat,
    vehicleId:held.vehicle,cycle:held.cycle,route:held.route,from:held.from_stop,to:held.to_stop};
   if(status.state==='riding'){
    if(!roads||roads.epoch!==held.epoch||roads.version!==held.world_version)return fail('isolated-board-scene-unavailable');
    if(!this.boardCatalog||this.boardCatalog.signature!==roads.signature){
     const g=declaredIsolatedRoster(roads);if(!g)return fail('isolated-board-ground-unavailable');this.boardCatalog={...g,signature:roads.signature};
    }
    const g=this.boardCatalog;
    if(manifest?.immutable!==2||manifest.roster!==JSON.stringify(g.roster)||await hash(JSON.stringify([topology,g.world.busGroundRevision(),apricotLines,apricotTiming]))!==held.topology)
     return fail('isolated-board-scene-unavailable');
    const pose=fleet(g.table,r.motionMs,g.world.busGroundRevision()).find(b=>b.vehicleId===held.vehicle);
    if(!pose||pose.cycle!==held.cycle||pose.route!==held.route)return fail('isolated-board-vehicle-changed');
    status.x=pose.x;status.y=pose.y;
   }
   return reply(status);
  }
  if(!from||!roads||roads.epoch!==from.epoch||roads.version!==from.version||from.waiting!==intent.route||from.seq!==intent.sequence)
   return fail('isolated-board-wait-required');
  const person=JSON.parse(from.person);
  if(person.cid!==a.cid||(person.generation??1)!==a.generation||!Number.isFinite(person.health)||person.health<1||person.deceased||
   person.lifeStatus==='deceased'||person.incident||person.caravan||person.serverDrive||person.ride||person.tram||
   person.railJourney||person.metro2Journey||person.coastRide||['custody','criminalHold','sentence'].includes(person.armory?.case?.stage))
   return fail('isolated-board-actor-unavailable');
  if(!this.boardCatalog||this.boardCatalog.signature!==roads.signature){
   const g=declaredIsolatedRoster(roads);if(!g)return fail('isolated-board-ground-unavailable');
   this.boardCatalog={...g,signature:roads.signature};
  }
  const g=this.boardCatalog,index=g.table.runs.findIndex(r=>r.r.key===intent.route),run=g.table.runs[index],next=g.table.runs[index+1];
  if(manifest?.immutable!==2||manifest.roster!==JSON.stringify(g.roster)||!run||!next||next.dir!==run.dir||
   await hash(JSON.stringify([topology,g.world.busGroundRevision(),apricotLines,apricotTiming]))!==from.topology)
   return fail('isolated-board-scene-unavailable');
  const clock=this.outer[isolatedD1ClockAuthority],c0=await clock.samplePhysical();
  if(!scoped(c0,a,from))return fail('isolated-board-clock-unavailable');
  const o0=observeIndependentStoppedDoor(g,run,from,c0);if(!o0)return fail('isolated-board-not-at-stopped-door');
  const first=await capture(db,a,session,from,run,c0,o0);if(!first)return fail('isolated-board-observation-expired');
  await new Promise(resolve=>setTimeout(resolve,40));
  const c1=await clock.samplePhysical();
  if(!scoped(c1,a,from)||c1.revision!==c0.revision||c1.motionMs-c0.motionMs<40||c1.motionMs-c0.motionMs>100||
   c1.serverMs-c0.serverMs!==c1.motionMs-c0.motionMs)return fail('isolated-board-continuity-expired');
  const o1=observeIndependentStoppedDoor(g,run,from,c1);if(!o1||o1.pose!==o0.pose)return fail('isolated-board-door-changed');
  const saved=await board(db,a,session,from,run,c1,o1,first,c0,g);
  return saved?reply({ok:true,state:'riding',leaseId:saved.lease_id,seatId:saved.seat,vehicleId:saved.vehicle,cycle:saved.cycle,
   route:saved.route,from:run.from,to:run.to,x:o1.bus.x,y:o1.bus.y}):fail('isolated-board-deadline-or-race');
 }
 async fetch(req){
  if(this.outer.WORLD63_ISOLATED_BOARD_ROLLOUT!=='independent-d1-board-v1'||!this.outer[isolatedD1ClockAuthority])return super.fetch(req);
  const u=new URL(req.url),intent=u.origin==='https://isolated-motion.internal'&&u.pathname===regionalMotionPath&&!u.search&&
   req.headers.get('X-Xile-Map-Mode')==='national-63'?await parseIndependentWaitIntent(req):null;
  if(intent?.op!=='board'){
   const result=await super.fetch(req);
   if(req.method!=='GET'||u.pathname!==regionalMotionPath||!result.ok)return result;
   const state=await result.clone().json();
   if(!['riding','awaiting-exit'].includes(state.state))return result;
   // The inherited status validated current clock/lease/pose. Add the exact
   // same seat from the still-current atomic proof, not from client state.
   const t=independentWaitSessionToken(req);if(!t||!this.a)return fail('isolated-board-session-required');
   const db=this.outer.WORLD63_PRIVATE_SIM_DB,a=this.a;
   const seat=await db.prepare(`SELECT b.seat FROM isolated_independent_board_receipts b
    JOIN world63_bus_motion m ON m.lease=b.lease_id AND m.receipt=b.boarding_receipt AND m.uid=b.uid AND m.cid=b.cid AND m.generation=b.generation
    JOIN world63_confirmed_bus_rides r ON r.lease_id=b.lease_id AND r.seat_id=b.seat AND r.delivered_motion_ms IS NULL
    JOIN sessions s ON s.user_id=b.uid AND s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE b.domain=? AND b.uid=? AND b.cid=? AND b.generation=? AND b.lease_id=?`)
    .bind(await hash(t),a.domain,a.uid,a.cid,a.generation,state.leaseId).first();
   return seat?reply({...state,seatId:seat.seat}):fail('isolated-board-seat-revalidation-required');
  }
  if(Object.keys(intent).length!==3||!nat(intent.sequence)||typeof intent.route!=='string'||!/^apricot-city-v2\/7\/\d{1,2}(?:\/back)?$/.test(intent.route))return fail('invalid-intent');
  if(this.fencedBusy)return fail('isolated-owner-in-use');this.fencedBusy=true;
  try{return await this.boardIndependent(req,intent)}catch{return fail('isolated-board-unavailable')}finally{this.fencedBusy=false}
 }
};
export const IndependentBoardOwner=withIndependentBoard();
