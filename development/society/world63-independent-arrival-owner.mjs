// Isolated same-writer actual alighting only. An elapsed timetable boundary
// does not constitute arrival evidence. A missed window retains the original
// seat until the same physical vehicle returns to the same stop/direction.
import {withIndependentBoard,observeIndependentStoppedDoor} from './world63-independent-board-owner.mjs';
import {independentWaitSessionToken,parseIndependentWaitIntent} from './world63-independent-wait-owner.mjs';
import {declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {isolatedD1ClockAuthority} from './world63-isolated-independent-clock.mjs';
import {regionalMotionPath} from './world63-regional-motion-owner.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {hash} from './worker.mjs';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {fleet} from '../../site/city2d-apricot-network.js';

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
const placeholders=n=>Array(n).fill('?').join(',');
export async function readIndependentHeldLease(db,a,session){
 return db.prepare(`WITH e AS (${epochSQL}) SELECT b.*,p.body AS person,json_extract(w.body,'$.works') AS works,
 json_extract(w.body,'$.now') AS processed
 FROM isolated_independent_board_receipts b JOIN world63_bus_motion m ON m.lease=b.lease_id AND m.receipt=b.boarding_receipt
 JOIN world63_confirmed_bus_rides r ON r.lease_id=b.lease_id AND r.delivered_motion_ms IS NULL AND r.seat_id=b.seat
 JOIN world63_bus_board_evidence v ON v.lease_id=b.lease_id AND v.frame=b.frame AND v.surface=b.surface
 JOIN society_world w ON w.singleton=1 AND w.version=b.world_version CROSS JOIN e
 JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=b.domain AND i.uid=b.uid AND i.cid=b.cid AND i.generation=b.generation
 JOIN society_entities p ON p.kind='people' AND p.entity_id=i.uid AND p.revision<=w.version
 JOIN sessions s ON s.user_id=i.uid AND s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 WHERE b.domain=? AND b.uid=? AND b.cid=? AND b.generation=? AND b.epoch=e.epoch AND e.command='initial-national-world'
 AND m.uid=i.uid AND m.cid=i.cid AND m.generation=i.generation AND m.world_epoch=b.epoch AND m.topology=b.topology
 AND m.seq=b.seq AND m.x IS NULL AND m.y IS NULL AND m.revision=b.revision AND m.motion_ms=b.motion_ms AND m.world_ms=b.world_ms
 AND r.uid=i.uid AND r.cid=i.cid AND r.generation=i.generation AND r.world_epoch=b.epoch AND r.vehicle_id=b.vehicle AND r.cycle=b.cycle
 AND r.route_key=b.route AND r.to_stop=b.to_stop AND r.arrival_phase=b.arrival_phase AND r.curb_x=b.curb_x AND r.curb_y=b.curb_y
 AND ${emptyCivic} AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins) AND (SELECT count(*) FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL)=1`)
  .bind(session,a.domain,a.uid,a.cid,a.generation).first()
}
const guard=`FROM wall CROSS JOIN e
 JOIN isolated_independent_board_receipts b ON b.lease_id=? AND b.boarding_receipt=?
 JOIN world63_bus_motion m ON m.lease=b.lease_id AND m.receipt=b.boarding_receipt AND m.seq=b.seq
 JOIN world63_confirmed_bus_rides r ON r.lease_id=b.lease_id AND r.delivered_motion_ms IS NULL AND r.seat_id=b.seat
 JOIN world63_bus_board_evidence be ON be.lease_id=b.lease_id AND be.frame=b.frame AND be.surface=b.surface
 JOIN society_world w ON w.singleton=1 AND w.version=b.world_version AND json_extract(w.body,'$.works') IS ? AND json_extract(w.body,'$.now')=?
 JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=b.domain AND i.uid=b.uid AND i.cid=b.cid AND i.generation=b.generation
 JOIN society_entities p ON p.kind='people' AND p.entity_id=i.uid AND p.body=? AND p.revision<=w.version
 JOIN sessions s ON s.user_id=i.uid AND s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 WHERE e.epoch=b.epoch AND e.command='initial-national-world' AND i.domain=? AND i.uid=? AND i.cid=? AND i.generation=?
 AND wall.at BETWEEN ? AND ? AND ${emptyCivic}
 AND m.uid=i.uid AND m.cid=i.cid AND m.generation=i.generation AND m.world_epoch=b.epoch AND m.topology=b.topology
 AND m.x IS NULL AND m.y IS NULL AND m.revision=b.revision AND m.world_ms=b.world_ms AND m.motion_ms=b.motion_ms
 AND r.uid=i.uid AND r.cid=i.cid AND r.generation=i.generation AND r.world_epoch=b.epoch AND r.vehicle_id=b.vehicle AND r.cycle=b.cycle
 AND r.to_stop=b.to_stop AND r.arrival_phase=b.arrival_phase AND r.curb_x=b.curb_x AND r.curb_y=b.curb_y
 AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins) AND (SELECT count(*) FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL)=1
 AND NOT EXISTS(SELECT 1 FROM world63_bus_arrival_windows WHERE lease_id=b.lease_id)
 AND EXISTS(SELECT 1 FROM isolated_clock_physical_sample s JOIN isolated_clock_anchor a ON a.singleton=1
  AND s.domain=a.domain AND s.epoch=a.epoch AND s.revision=a.revision
  WHERE s.singleton=1 AND s.sample_id=? AND s.domain=? AND s.epoch=? AND s.revision=? AND s.wall_ms=?
  AND s.motion_ms=? AND s.world_ms=? AND s.motion_ms=a.anchor_motion_ms+s.wall_ms-a.anchor_wall_ms
  AND s.world_ms=a.anchor_world_ms+CAST((s.wall_ms-a.anchor_wall_ms)*a.rate AS INTEGER))`;
const guardArgs=(a,session,h,c)=>[h.lease_id,h.boarding_receipt,h.works,h.processed,h.person,session,a.domain,a.uid,a.cid,a.generation,
 c.serverMs,c.serverMs+100,c.d1Proof.sampleId,c.d1Proof.domain,c.d1Proof.epoch,c.revision,c.serverMs,c.motionMs,c.worldMs];
function scoped(c,a,h){
 return c?.ok&&c.d1Proof&&c.d1Proof.domain===a.domain&&c.d1Proof.epoch===h.epoch&&c.revision===h.revision&&
 c.worldMs>=h.processed&&c.motionMs>=h.motion_ms&&c.worldMs>=h.world_ms
}
export function observeIndependentArrival(g,run,h,c){
 const point={x:h.curb_x,y:h.curb_y},o=observeIndependentStoppedDoor(g,run,point,c,{vehicleId:h.vehicle,inventoryRequired:false});
 if(!o||o.bus.atStop!==h.to_stop||o.bus.vehicleId!==h.vehicle||o.bus.route!==run.r.key)return null;
 const laps=o.bus.cycle-h.cycle;
 return nat(laps)&&c.motionMs>=h.arrival_phase+laps*g.table.policy.period?o:null
}
async function capture(db,a,session,h,c,o){
 const id=crypto.randomUUID(),v=[id,h.lease_id,h.seat,h.vehicle,o.bus.cycle,o.bus.route,o.pose,c.motionMs,c.worldMs,c.d1Proof.sampleId,c.serverMs];
 return db.prepare(`WITH wall AS MATERIALIZED(SELECT ${wall} AS at),e AS (${epochSQL})
 INSERT INTO isolated_arrival_observations SELECT ${placeholders(v.length)},wall.at ${guard} RETURNING observation`)
  .bind(...v,...guardArgs(a,session,h,c)).first()
}
async function release(db,a,session,h,c,o,first,c0,g){
 const surface=crypto.randomUUID(),frame=crypto.randomUUID(),{bus}=o;
 const surfaceBody=JSON.stringify({route:bus.route,cycle:bus.cycle,coverage:{vehicles:true,parked:true,pedestrians:true,closures:true},
  bodies:[],inventory:o.inventory??null});
 const frameBody=JSON.stringify({surfaceToken:surface,source:'committed-vehicle-frame',route:bus.route,vehicleId:bus.vehicleId,cycle:bus.cycle,
  atStop:bus.atStop,nextStop:bus.nextStop,arrivalPhase:bus.arrivalPhase,x:bus.x,y:bus.y,angle:bus.angle,doorX:bus.doorX,doorY:bus.doorY,
  epoch:h.epoch,version:h.world_version,revision:c.revision,motionMs:c.motionMs,worldMs:c.worldMs,surfaceVersion:c.serverMs,
  speed:0,safe:true,stillSince:c0.motionMs,doorOpen:true});
 const v=[h.lease_id,h.boarding_receipt,h.seat,h.vehicle,bus.cycle,bus.route,h.seq+1,h.curb_x,h.curb_y,g.world.busGroundRevision(),
  first.observation,frame,surface,frameBody,surfaceBody,c.motionMs,c.worldMs,c.d1Proof.sampleId,c.serverMs];
 return db.prepare(`WITH wall AS MATERIALIZED(SELECT ${wall} AS at),e AS (${epochSQL})
 INSERT INTO isolated_independent_arrival_receipts SELECT ${placeholders(v.length)},wall.at ${guard}
 AND EXISTS(SELECT 1 FROM isolated_arrival_observations o WHERE o.observation=? AND o.lease_id=b.lease_id
  AND o.seat=b.seat AND o.vehicle=b.vehicle AND o.cycle=? AND o.route=? AND o.pose=? AND o.sample_id=?
  AND o.motion_ms=? AND o.world_ms=? AND o.sampled_server_ms=? AND ?-o.motion_ms BETWEEN 40 AND 100
  AND ?-o.sampled_server_ms BETWEEN 40 AND 100)
 RETURNING lease_id,seq,x,y`)
  .bind(...v,...guardArgs(a,session,h,c),first.observation,bus.cycle,bus.route,o.pose,c0.d1Proof.sampleId,c0.motionMs,c0.worldMs,c0.serverMs,c.motionMs,c.serverMs).first()
}
function riding(h,c,g){
 const result={ok:true,state:c.motionMs<h.arrival_phase?'riding':'awaiting-exit',leaseId:h.lease_id,seatId:h.seat,
  vehicleId:h.vehicle,cycle:h.cycle,route:h.route,from:h.from_stop,to:h.to_stop};
 if(result.state==='riding'){const pose=fleet(g.table,c.motionMs,g.world.busGroundRevision()).find(b=>b.vehicleId===h.vehicle);
  if(!pose||pose.cycle!==h.cycle||pose.route!==h.route)return fail('isolated-arrival-vehicle-changed');result.x=pose.x;result.y=pose.y}
 return reply(result)
}
export const withIndependentArrival=(Base=withIndependentBoard())=>class IndependentArrivalOwner extends Base{
 async arrivalIndependent(req){
  const raw=independentWaitSessionToken(req);if(!raw)return fail('isolated-arrival-session-required');
  return this.arrivalIndependentSession(await hash(raw))
 }
 // Private server capability for a durable explicit arrival intent.
 // Every sample and atomic release still checks the exact D1 session.
 async arrivalIndependentSession(session){
  if(!/^[0-9a-f]{64}$/.test(session)||!await this.init()||this.controller?.lakeTask||this.controller?.lakeRequest)return fail('isolated-owner-in-use');
  const a=this.a,db=this.outer.WORLD63_PRIVATE_SIM_DB,registry=this.outer.WORLD63_ISOLATED_SCENE_DB;
  const [h,roads,manifest,completed]=await Promise.all([readIndependentHeldLease(db,a,session),readMunicipalRoadGround(db),
   registry.prepare(`SELECT roster,(SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN
    ('isolated_scene_manifest_update','isolated_scene_manifest_delete')) AS immutable
    FROM isolated_scene_manifest WHERE singleton=1 AND domain=? AND owner_id='apricot-north-exclusive-v1'`).bind(a.domain).first(),
   db.prepare(`WITH e AS (${epochSQL}) SELECT q.seq,q.x,q.y,b.to_stop FROM isolated_independent_arrival_receipts q
    JOIN isolated_independent_board_receipts b ON b.lease_id=q.lease_id
    JOIN world63_bus_motion m ON m.uid=b.uid AND m.cid=b.cid AND m.generation=b.generation AND m.world_epoch=b.epoch
     AND m.receipt='exit:'||q.lease_id AND m.seq=q.seq AND m.x=q.x AND m.y=q.y AND m.lease IS NULL
    JOIN world63_confirmed_bus_rides r ON r.lease_id=q.lease_id AND r.delivered_motion_ms=q.motion_ms AND r.delivered_world_ms=q.world_ms
    JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=b.domain AND i.uid=b.uid AND i.cid=b.cid AND i.generation=b.generation
    JOIN society_world w ON w.singleton=1 AND w.version>=b.world_version CROSS JOIN e
    JOIN isolated_clock_anchor ca ON ca.singleton=1 AND ca.domain=b.domain AND ca.epoch=b.epoch AND ca.revision=b.revision
    JOIN sessions s ON s.user_id=b.uid AND s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE b.domain=? AND b.uid=? AND b.cid=? AND b.generation=? AND e.epoch=b.epoch AND e.command='initial-national-world' AND m.revision=b.revision`).bind(session,a.domain,a.uid,a.cid,a.generation).first()]);
  if(completed)return reply({ok:true,state:'walking',seq:completed.seq,x:completed.x,y:completed.y,stop:completed.to_stop});
  if(!h||!roads||roads.epoch!==h.epoch||roads.version!==h.world_version)return fail('isolated-arrival-lease-required');
  const p=JSON.parse(h.person);
  if(p.cid!==a.cid||(p.generation??1)!==a.generation||!Number.isFinite(p.health)||p.health<1||p.deceased||
   p.lifeStatus==='deceased'||p.incident||p.caravan||p.serverDrive||p.ride||p.tram||p.railJourney||p.metro2Journey||p.coastRide||
   ['custody','criminalHold','sentence'].includes(p.armory?.case?.stage))return fail('isolated-arrival-actor-unavailable');
  if(!this.arrivalCatalog||this.arrivalCatalog.signature!==roads.signature){
   const g=declaredIsolatedRoster(roads);if(!g)return fail('isolated-arrival-ground-unavailable');this.arrivalCatalog={...g,signature:roads.signature}
  }
  const g=this.arrivalCatalog,index=g.table.runs.findIndex(r=>r.r.key===h.route),origin=g.table.runs[index],run=g.table.runs[index+1];
  if(!origin||!run||run.dir!==origin.dir||run.from!==h.to_stop||manifest?.immutable!==2||manifest.roster!==JSON.stringify(g.roster)||
   await hash(JSON.stringify([topology,g.world.busGroundRevision(),apricotLines,apricotTiming]))!==h.topology)return fail('isolated-arrival-scene-unavailable');
  const clock=this.outer[isolatedD1ClockAuthority],c0=await clock.samplePhysical();
  if(!scoped(c0,a,h))return fail('isolated-arrival-clock-unavailable');
  if(c0.motionMs<h.arrival_phase)return riding(h,c0,g);
  const o0=observeIndependentArrival(g,run,h,c0);if(!o0)return riding(h,c0,g);
  const first=await capture(db,a,session,h,c0,o0);if(!first)return fail('isolated-arrival-observation-expired');
  await new Promise(resolve=>setTimeout(resolve,40));
  const c1=await clock.samplePhysical();
  if(!scoped(c1,a,h)||c1.motionMs-c0.motionMs<40||c1.motionMs-c0.motionMs>100||
   c1.serverMs-c0.serverMs!==c1.motionMs-c0.motionMs)return fail('isolated-arrival-continuity-expired');
  const o1=observeIndependentArrival(g,run,h,c1);if(!o1||o0.pose!==o1.pose)return riding(h,c1,g);
  const saved=await release(db,a,session,h,c1,o1,first,c0,g);
  return saved?reply({ok:true,state:'walking',seq:saved.seq,x:saved.x,y:saved.y,stop:h.to_stop}):fail('isolated-arrival-deadline-or-race')
 }
 async fetch(req){
  if(this.outer.WORLD63_ISOLATED_ARRIVAL_ROLLOUT!=='independent-d1-arrival-v1'||!this.outer[isolatedD1ClockAuthority])return super.fetch(req);
  const u=new URL(req.url),intent=u.origin==='https://isolated-motion.internal'&&u.pathname===regionalMotionPath&&!u.search&&
   req.headers.get('X-Xile-Map-Mode')==='national-63'?await parseIndependentWaitIntent(req):null;
  if(intent?.op!=='advance')return super.fetch(req);
  if(Object.keys(intent).length!==1)return fail('invalid-intent');
  if(this.fencedBusy)return fail('isolated-owner-in-use');this.fencedBusy=true;
  try{return await this.arrivalIndependent(req)}catch{return fail('isolated-arrival-unavailable')}finally{this.fencedBusy=false}
 }
};
export const IndependentArrivalOwner=withIndependentArrival();
