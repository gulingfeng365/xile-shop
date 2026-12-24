// Optional independent-time waiting only. No boarding, seat, fare, arrival
// or lake admission until their own exact writer-clock receipts are migrated.
import {LatencyFencedExclusiveOwner} from './world63-exclusive-latency-step.mjs';
import {declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {isolatedD1ClockAuthority} from './world63-isolated-independent-clock.mjs';
import {regionalMotionPath} from './world63-regional-motion-owner.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {hash} from './worker.mjs';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {fleet} from '../../site/city2d-apricot-network.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {flows,roadVehicleFootprint,occupiedLanding,pedestrianVehicleBlocked,createRoadClearance} from '../../site/city2d-traffic.js';

const nat=n=>Number.isSafeInteger(n)&&n>=0;
const reply=(data,status=data.ok?200:409)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const fail=code=>reply({ok:false,code});
const topology='apricot-city-v2/verified-frame/1';
const emptyCivic=`COALESCE(json_type(w.body,'$.couriers'),'array')='array'
 AND COALESCE(json_array_length(w.body,'$.couriers'),0)=0
 AND COALESCE(json_type(w.body,'$.assemblies'),'array')='array'
 AND COALESCE(json_array_length(w.body,'$.assemblies'),0)=0`;
const epochSQL=`SELECT request_id||':'||world_ms AS epoch,command FROM society_receipts
 WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
 OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
export const independentWaitSessionToken=req=>{
 const cs=(req.headers.get('cookie')??'').split(/;\s*/).filter(s=>s.startsWith('__Host-xile_session='));
 return cs.length===1&&/^[A-Za-z0-9_-]{16,256}$/.test(cs[0].slice(20))?cs[0].slice(20):null
};
export async function parseIndependentWaitIntent(req){
 if(req.method!=='POST'||req.headers.get('content-type')?.split(';')[0].trim()!=='application/json'||
   req.headers.get('origin')!==new URL(req.url).origin)return null;
 const cl=req.headers.get('content-length');if(cl&&Number(cl)>512)return null;
 const reader=req.clone().body?.getReader();if(!reader)return null;
 let size=0,s='';const dec=new TextDecoder('utf-8',{fatal:true});
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;
  if(size>512){await reader.cancel();return null}s+=dec.decode(value,{stream:true})}
  return JSON.parse(s+dec.decode())}catch{return null}
}
export async function prepareIndependentWait(db,a,session){
 return db.prepare(`WITH e AS (${epochSQL})
 SELECT w.version,json_extract(w.body,'$.now') AS processed,json_extract(w.body,'$.works') AS works,p.body AS person,
 e.epoch,m.seq,m.receipt,m.topology,m.revision,m.x,m.y,m.motion_ms,m.world_ms,q.route AS waiting
 FROM society_world w CROSS JOIN e
 JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=? AND i.uid=? AND i.cid=? AND i.generation=?
 JOIN society_entities p ON p.kind='people' AND p.entity_id=i.uid AND p.revision<=w.version
 JOIN world63_bus_motion m ON m.uid=i.uid AND m.cid=i.cid AND m.generation=i.generation AND m.world_epoch=e.epoch
 JOIN sessions s ON s.user_id=i.uid AND s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 LEFT JOIN world63_bus_wait q ON q.receipt=m.receipt
 WHERE w.singleton=1 AND e.command='initial-national-world' AND m.lease IS NULL
 AND json_extract(w.body,'$.format')=2 AND json_type(w.body,'$.now')='integer' AND ${emptyCivic}
 AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins)
 AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL)`)
 .bind(a.domain,a.uid,a.cid,a.generation,session).first()
}
function clearLocal(world,table,clock,from,to){
 const distance=Math.hypot(from.x-to.x,from.y-to.y);
 if(distance>12||clock.motionMs-from.motion_ms<Math.ceil(340*distance/12)||clock.worldMs<from.world_ms)return false;
 for(let i=0,steps=Math.max(1,Math.ceil(distance));i<=steps;i++){
  const x=from.x+(to.x-from.x)*i/steps,y=from.y+(to.y-from.y)*i/steps,tile=world.at(x,y);
  if(!tile||tile.lake||tile.network?.tunnel||blocker('street',x,y,world,true)||pedestrianRoadPlace(tile,x,y)==='road')return false
 }
 // Same conservative closed-domain traffic treatment as the strict #385
 // physical walk: scheduled real fleet, nominal ambient and corrected lanes.
 const bodyOf=v=>({...roadVehicleFootprint(v),kind:v.bus?'bus':'car',level:'surface'});
 const buses=fleet(table,clock.motionMs,world.busGroundRevision()).map(bodyOf),tiles=new Map();
 for(const dx of [-320,0,320])for(const dy of [-320,0,320]){
  const tile=world.at(to.x+dx,to.y+dy);if(!tile)return false;tiles.set(tile.key,tile)
 }
 const ambient=[...tiles.values()].flatMap(t=>flows(t,clock.motionMs));
 const lanes=createRoadClearance()(ambient,buses,clock.motionMs,bodyOf,null,world);
 const bodies=buses.concat(ambient.map(bodyOf),lanes.map(bodyOf));
 if(!bodies.every(b=>[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&b.halfLength>0&&b.halfWidth>0))return false;
 return !occupiedLanding(bodies,to.x,to.y)&&!pedestrianVehicleBlocked(bodies,from.x,from.y,to.x,to.y)
}
const wallSQL="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
async function commit(db,a,session,from,to,route,frame){
 const receipt=crypto.randomUUID(),p=frame.d1Proof;
 // Same D1 writer & immutable anchor, not Worker Date.now(), no additional
 // clock/network roundtrip between actual physical sample and receipt.
 const saved=await db.prepare(`WITH wall AS MATERIALIZED (SELECT ${wallSQL} AS at),e AS (${epochSQL})
 INSERT INTO isolated_independent_wait_receipts
 SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,wall.at FROM wall CROSS JOIN e
 JOIN society_world w ON w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=? AND json_extract(w.body,'$.works') IS ?
 JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=? AND i.uid=? AND i.cid=? AND i.generation=?
 JOIN society_entities person ON person.kind='people' AND person.entity_id=i.uid AND person.body=? AND person.revision<=w.version
 JOIN sessions s ON s.user_id=i.uid AND s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 JOIN world63_bus_motion m ON m.uid=i.uid AND m.cid=i.cid AND m.generation=i.generation AND m.world_epoch=e.epoch
 WHERE e.epoch=? AND e.command='initial-national-world' AND ${emptyCivic}
 AND wall.at BETWEEN ? AND ?
 AND m.lease IS NULL AND m.topology=? AND m.revision=? AND m.receipt=? AND m.seq=? AND m.x=? AND m.y=? AND m.motion_ms=? AND m.world_ms=?
 AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins)
 AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL)
 AND EXISTS(SELECT 1 FROM isolated_clock_physical_sample s JOIN isolated_clock_anchor a ON a.singleton=1
  AND s.domain=a.domain AND s.epoch=a.epoch AND s.revision=a.revision
  WHERE s.singleton=1 AND s.sample_id=? AND s.domain=? AND s.epoch=? AND s.revision=? AND s.wall_ms=?
  AND s.motion_ms=? AND s.world_ms=?
  AND s.motion_ms=a.anchor_motion_ms+s.wall_ms-a.anchor_wall_ms
  AND s.world_ms=a.anchor_world_ms+CAST((s.wall_ms-a.anchor_wall_ms)*a.rate AS INTEGER))
 RETURNING receipt,seq,x,y,committed_server_ms`).bind(receipt,a.uid,a.cid,a.generation,from.epoch,from.topology,frame.revision,from.version,
  from.receipt,from.seq,from.seq+1,from.x,from.y,route,to.x,to.y,frame.motionMs,frame.worldMs,p.sampleId,frame.serverMs,
  from.version,from.processed,from.works,a.domain,a.uid,a.cid,a.generation,from.person,session,from.epoch,
  frame.serverMs,frame.serverMs+100,from.topology,frame.revision,from.receipt,from.seq,from.x,from.y,from.motion_ms,from.world_ms,
  p.sampleId,p.domain,p.epoch,frame.revision,frame.serverMs,frame.motionMs,frame.worldMs).first();
 return saved
}
const waiting=(row,run,route)=>reply({ok:true,state:'waiting',from:run.from,to:run.to,route,seq:row.seq,x:row.x,y:row.y});
export const withIndependentWait=(Base=LatencyFencedExclusiveOwner)=>class IndependentWaitOwner extends Base{
 constructor(ctx,env){super(ctx,env);this.waitCatalog=null}
 async waitIndependentPlatform(req,intent){
  if(!await this.init()||this.controller?.lakeTask||this.controller?.lakeRequest)return fail('isolated-owner-in-use');
  const a=this.a,raw=independentWaitSessionToken(req);if(!raw)return fail('isolated-wait-session-required');
  const db=this.outer.WORLD63_PRIVATE_SIM_DB,registry=this.outer.WORLD63_ISOLATED_SCENE_DB,session=await hash(raw);
  // Preflight all cross-D1 and ground/catalog reads before the deadline starts.
  const [from,roads,manifest]=await Promise.all([prepareIndependentWait(db,a,session),readMunicipalRoadGround(db),
   registry.prepare(`SELECT roster,(SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN
    ('isolated_scene_manifest_update','isolated_scene_manifest_delete')) AS immutable
    FROM isolated_scene_manifest WHERE singleton=1 AND domain=? AND owner_id='apricot-north-exclusive-v1'`).bind(a.domain).first()]);
  if(!from||!roads||roads.epoch!==from.epoch||roads.version!==from.version)return fail('isolated-wait-source-unavailable');
  const person=JSON.parse(from.person);
  if(person.cid!==a.cid||(person.generation??1)!==a.generation||!Number.isFinite(person.health)||person.health<1||
   person.deceased||person.lifeStatus==='deceased'||person.incident||person.caravan||person.serverDrive||person.ride||
   person.tram||person.railJourney||person.metro2Journey||person.coastRide||
   ['custody','criminalHold','sentence'].includes(person.armory?.case?.stage))return fail('isolated-wait-actor-unavailable');
  if(!this.waitCatalog||this.waitCatalog.signature!==roads.signature){
   const c=declaredIsolatedRoster(roads);if(!c)return fail('isolated-wait-ground-unavailable');
   this.waitCatalog={...c,signature:roads.signature}
  }
  const g=this.waitCatalog;
  if(manifest?.immutable!==2||manifest.roster!==JSON.stringify(g.roster))return fail('isolated-wait-roster-mismatch');
  const index=g.table.runs.findIndex(r=>r.r.key===intent.route),run=g.table.runs[index],next=g.table.runs[index+1];
  if(!run||!next||next.dir!==run.dir)return fail('isolated-wait-invalid-service');
  const target=g.table.points.get(run.from),digest=await hash(JSON.stringify([topology,g.world.busGroundRevision(),apricotLines,apricotTiming]));
  if(!target||digest!==from.topology)return fail('isolated-wait-stale-ground');
  if(from.seq===intent.sequence&&from.waiting===intent.route&&from.x===target.x&&from.y===target.y)return waiting(from,run,intent.route);
  if(!from.seq||from.seq+1!==intent.sequence||Math.hypot(from.x-target.x,from.y-target.y)>12)return fail('isolated-wait-not-at-platform');
  const frame=await this.outer[isolatedD1ClockAuthority].samplePhysical();
  if(!frame?.ok||!frame.d1Proof||frame.revision!==from.revision||frame.d1Proof.epoch!==from.epoch||
   frame.d1Proof.domain!==a.domain||frame.worldMs<from.processed)return fail('isolated-wait-clock-unavailable');
  if(!clearLocal(g.world,g.table,frame,from,target))return fail('isolated-wait-platform-blocked');
  const saved=await commit(db,a,session,from,target,intent.route,frame);
  return saved?waiting(saved,run,intent.route):fail('isolated-wait-deadline-or-race')
 }
 async fetch(req){
  if(this.outer.WORLD63_ISOLATED_WAIT_ROLLOUT!=='independent-d1-wait-v1'||!this.outer[isolatedD1ClockAuthority])return super.fetch(req);
  const u=new URL(req.url);
  const intent=u.origin==='https://isolated-motion.internal'&&u.pathname===regionalMotionPath&&!u.search&&req.headers.get('X-Xile-Map-Mode')==='national-63'?await parseIndependentWaitIntent(req):null;
  if(intent?.op!=='wait')return super.fetch(req);
  if(Object.keys(intent).length!==3||!nat(intent.sequence)||typeof intent.route!=='string'||!/^apricot-city-v2\/7\/\d{1,2}(?:\/back)?$/.test(intent.route))
   return fail('invalid-intent');
  if(this.fencedBusy)return fail('isolated-owner-in-use');
  this.fencedBusy=true;
  try{return await this.waitIndependentPlatform(req,intent)}catch{return fail('isolated-wait-unavailable')}finally{this.fencedBusy=false}
 }
};
export const IndependentWaitOwner=withIndependentWait();
