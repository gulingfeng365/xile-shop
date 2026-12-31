import {otherMotionIntentFence} from './world63-isolated-simulation-intent.mjs';
// Explicit isolated fast-step candidate. Pre-read D1 evidence before sampling
// the moving clock; do one guarded write inside the physical deadline.
// Public traffic/lake/seat rules unchanged. No unproven public positions.
import {ExclusiveIsolatedMotionOwner,declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {regionalMotionPath} from './world63-regional-motion-owner.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
import {isolatedD1ClockAuthority} from './world63-isolated-independent-clock.mjs';
import {planWorld63StreetHop} from './world63-street-hop.mjs';
import {hash} from './worker.mjs';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {fleet} from '../../site/city2d-apricot-network.js';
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
const token=req=>{
 const cs=(req.headers.get('cookie')??'').split(/;\s*/).filter(s=>s.startsWith('__Host-xile_session='));
 return cs.length===1&&/^[A-Za-z0-9_-]{16,256}$/.test(cs[0].slice(20))?cs[0].slice(20):null
};
async function readIntent(req){
 if(req.method!=='POST'||req.headers.get('content-type')?.split(';')[0].trim()!=='application/json'||
   req.headers.get('origin')!==new URL(req.url).origin)return null;
 const cl=req.headers.get('content-length');if(cl&&Number(cl)>512)return null;
 const reader=req.clone().body?.getReader();if(!reader)return null;
 let size=0,s='';const dec=new TextDecoder('utf-8',{fatal:true});
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;
  if(size>512){await reader.cancel();return null}s+=dec.decode(value,{stream:true})}
  return JSON.parse(s+dec.decode())}catch{return null}
}
const safeAge=n=>String(Math.min(999999,Math.max(0,Math.round(Math.abs(n)))));
const clockFailure=(stage,reason,{retry=false,age}={})=>({ok:false,retry,code:
 'isolated-step-'+stage+'-clock-'+reason+(age===undefined?'':'-ms-'+safeAge(age))});
async function clock(env,stage){
 // serverMs is part of the true clock envelope, discarded by the normal
 // projection. Expose only safe failure categories and bounded timing on
 // authenticated private error codes (the gateway strips all other detail).
 try{
  const res=await env.WORLD_CLOCK.fetch(new Request('https://xn--fjqs1p.shop/api/world/clock'));
  if(!res.ok)return clockFailure(stage,'response',{retry:true});
  let raw;try{raw=await res.json()}catch{return clockFailure(stage,'json')}
  if(raw?.protocol!==dualPhaseV1)return clockFailure(stage,'protocol');
  let c;try{c=admittedWorldClock(raw,{dual:true})}catch{return clockFailure(stage,'shape')}
  if(c.paused)return clockFailure(stage,'paused');
  if(!nat(raw.serverMs))return clockFailure(stage,'missing-server-wall');
  const age=Date.now()-raw.serverMs;
  if(age< -2)return clockFailure(stage,'wall-future',{retry:true,age});
  if(age>100)return clockFailure(stage,'wall-aged',{retry:true,age});
  return {ok:true,...c,serverMs:raw.serverMs}
 }catch{return clockFailure(stage,'transport',{retry:true})}
}
function pairProblem(a,b){
 if(a.revision!==b.revision||a.rate!==b.rate)return clockFailure('pair','revision-or-rate');
 const dt=b.motionMs-a.motionMs,wall=b.serverMs-a.serverMs;
 if(!nat(dt)||!nat(wall))return clockFailure('pair','regressed');
 if(dt>100)return clockFailure('pair','motion-aged',{retry:true,age:dt});
 if(wall>100)return clockFailure('pair','wall-aged',{retry:true,age:wall});
 if(Math.abs(dt-wall)>2||Math.abs(b.worldMs-a.worldMs-dt*a.rate)>a.rate+1)return clockFailure('pair','discontinuity');
 return null
}
async function prepare(db,a,session){
 return db.prepare(`WITH e AS (${epochSQL})
 SELECT w.version,json_extract(w.body,'$.now') AS processed,json_extract(w.body,'$.works') AS works,p.body AS person,
  e.epoch,m.seq,m.receipt,m.topology,m.revision,m.x,m.y,m.motion_ms,m.world_ms
 FROM society_world w CROSS JOIN e
 JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=? AND i.uid=? AND i.cid=? AND i.generation=?
 JOIN society_entities p ON p.kind='people' AND p.entity_id=i.uid AND p.revision<=w.version
 JOIN world63_bus_motion m ON m.uid=i.uid AND m.cid=i.cid AND m.generation=i.generation AND m.world_epoch=e.epoch
 JOIN sessions s ON s.user_id=i.uid AND s.token_hash=? AND s.expires_at>?
 WHERE w.singleton=1 AND e.command='initial-national-world' AND m.lease IS NULL
 AND json_extract(w.body,'$.format')=2 AND json_type(w.body,'$.now')='integer' AND ${emptyCivic}
 AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins)`).bind(a.domain,a.uid,a.cid,a.generation,session,new Date().toISOString()).first()
}
const bodyOf=v=>({...roadVehicleFootprint(v),kind:v.bus?'bus':'car',level:'surface'});
export function isolatedLocalClearance(world,table,clock,plan){
 const buses=fleet(table,clock.motionMs,world.busGroundRevision()).map(bodyOf);
 const tiles=new Map();
 for(const dx of [-320,0,320])for(const dy of [-320,0,320]){
  const tile=world.at(plan.next.x+dx,plan.next.y+dy);if(!tile)return false;tiles.set(tile.key,tile)
 }
 const ambient=[...tiles.values()].flatMap(t=>flows(t,clock.motionMs));
 const lanes=createRoadClearance()(ambient,buses,clock.motionMs,bodyOf,null,world);
 // Reserve nominal AND corrected traffic poses rather than making the
 // current actor clear its own path through a yielding vehicle.
 const bodies=buses.concat(ambient.map(bodyOf),lanes.map(bodyOf));
 if(!bodies.every(b=>[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&b.halfLength>0&&b.halfWidth>0))return false;
 return occupiedLanding(bodies,plan.next.x,plan.next.y)||
  pedestrianVehicleBlocked(bodies,plan.expected.x,plan.expected.y,plan.next.x,plan.next.y)?'traffic':true
}
const wallSQL="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
async function commit(db,a,session,from,p,frame,env){
 const otherIntent=otherMotionIntentFence(env);if(!otherIntent)return fail('simulation-command-unavailable');
 const r=crypto.randomUUID();
 const proof=frame.d1Proof;
 // Optional independent D1 clock: exact primary-write sample AND immutable
 // anchor verified by the SAME statement as the physical foot receipt.
 const fenced=proof?` AND EXISTS(SELECT 1 FROM isolated_clock_physical_sample s JOIN isolated_clock_anchor a
  ON a.singleton=1 AND s.domain=a.domain AND s.epoch=a.epoch AND s.revision=a.revision
  WHERE s.singleton=1 AND s.sample_id=? AND s.domain=? AND s.epoch=? AND s.revision=? AND s.wall_ms=?
  AND s.motion_ms=? AND s.world_ms=?
  AND s.motion_ms=a.anchor_motion_ms+s.wall_ms-a.anchor_wall_ms
  AND s.world_ms=a.anchor_world_ms+CAST((s.wall_ms-a.anchor_wall_ms)*a.rate AS INTEGER))`:'';
 const saved=await db.prepare(`WITH wall AS MATERIALIZED (SELECT ${wallSQL} AS at),e AS (${epochSQL})
 INSERT INTO isolated_fast_step_receipts
 SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,wall.at FROM wall CROSS JOIN e
 JOIN society_world w ON w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=? AND json_extract(w.body,'$.works') IS ?
 JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=? AND i.uid=? AND i.cid=? AND i.generation=?
 JOIN society_entities person ON person.kind='people' AND person.entity_id=i.uid AND person.body=? AND person.revision<=w.version
 JOIN sessions s ON s.user_id=i.uid AND s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 JOIN world63_bus_motion m ON m.uid=i.uid AND m.cid=i.cid AND m.generation=i.generation AND m.world_epoch=e.epoch
 WHERE e.epoch=? AND e.command='initial-national-world' AND ${emptyCivic}
 AND wall.at BETWEEN ? AND ?
 AND m.lease IS NULL AND m.topology=? AND m.revision=? AND m.receipt=? AND m.seq=? AND m.x=? AND m.y=?
 AND m.motion_ms=? AND m.world_ms=?
 AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins)${fenced}${otherIntent.sql}
 RETURNING receipt,seq,x,y,committed_server_ms`).bind(
  r,a.uid,a.cid,a.generation,from.epoch,from.topology,frame.revision,from.version,from.receipt,from.seq,p.next.sequence,
  from.x,from.y,p.next.x,p.next.y,frame.motionMs,frame.worldMs,frame.serverMs,
  from.version,from.processed,from.works,a.domain,a.uid,a.cid,a.generation,from.person,session,from.epoch,
  proof?frame.serverMs:frame.serverMs-2,frame.serverMs+100,from.topology,frame.revision,from.receipt,from.seq,from.x,from.y,from.motion_ms,from.world_ms,
  ...(proof?[proof.sampleId,proof.domain,proof.epoch,frame.revision,frame.serverMs,frame.motionMs,frame.worldMs]:[]),...otherIntent.args).first();
 return saved?reply({ok:true,state:'walking',seq:saved.seq,x:saved.x,y:saved.y}):fail('isolated-step-deadline-or-race')
}
// One serial explicit isolated owner. Only actual step intents enter this
// path, never place, bus seating, lake, or normal browser public positions.
export class LatencyFencedExclusiveOwner extends ExclusiveIsolatedMotionOwner{
 constructor(ctx,env){super(ctx,env);this.fencedBusy=false;this.fastCatalog=null}
 async fastStep(req,intent){
  if(!await this.init()||this.controller?.lakeTask||this.controller?.lakeRequest)return fail('isolated-owner-in-use');
  const a=this.a,raw=token(req);if(!raw)return fail('isolated-step-session-required');
  const db=this.outer.WORLD63_PRIVATE_SIM_DB,registry=this.outer.WORLD63_ISOLATED_SCENE_DB,session=await hash(raw);
  // All remote and expensive work BEFORE the physics clock is sampled.
  const [from,roads,manifest]=await Promise.all([prepare(db,a,session),readMunicipalRoadGround(db),
   registry.prepare(`SELECT roster,(SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN
    ('isolated_scene_manifest_update','isolated_scene_manifest_delete')) AS immutable
    FROM isolated_scene_manifest WHERE singleton=1 AND domain=? AND owner_id='apricot-north-exclusive-v1'`).bind(a.domain).first()]);
  if(!from||!roads||roads.epoch!==from.epoch||roads.version!==from.version)return fail('isolated-step-source-unavailable');
  const person=JSON.parse(from.person);
  if(person.cid!==a.cid||(person.generation??1)!==a.generation||!Number.isFinite(person.health)||person.health<1||
   person.deceased||person.lifeStatus==='deceased'||person.incident||person.caravan||person.serverDrive||person.ride||
   person.tram||person.railJourney||person.metro2Journey||person.coastRide||
   ['custody','criminalHold','sentence'].includes(person.armory?.case?.stage))return fail('isolated-step-actor-unavailable');
  if(!this.fastCatalog||this.fastCatalog.signature!==roads.signature){
   const c=declaredIsolatedRoster(roads);if(!c)return fail('isolated-step-ground-unavailable');
   this.fastCatalog={...c,signature:roads.signature}
  }
  const g=this.fastCatalog;
  if(manifest?.immutable!==2||manifest.roster!==JSON.stringify(g.roster))return fail('isolated-step-roster-mismatch');
  const digest=await hash(JSON.stringify([topology,g.world.busGroundRevision(),apricotLines,apricotTiming]));
  if(digest!==from.topology)return fail('isolated-step-stale-ground');
  const accepted={source:'street-hop',cid:a.cid,worldEpoch:from.epoch,generation:a.generation,room:'street',
   topologyVersion:digest,sequence:from.seq,x:from.x,y:from.y,worldMs:from.world_ms,motionMs:from.motion_ms,clockRevision:from.revision};
  const independent=this.outer[isolatedD1ClockAuthority];
  if(independent){
   const frame=await independent.samplePhysical();
   if(!frame?.ok||!frame.d1Proof)return fail('isolated-step-d1-clock-unavailable');
   if(frame.revision!==from.revision||frame.d1Proof.epoch!==from.epoch||frame.d1Proof.domain!==a.domain)
    return fail('isolated-step-d1-clock-scope-changed');
   if(frame.worldMs<from.processed)return fail('isolated-step-clock-before-processed-ms-'+safeAge(from.processed-frame.worldMs));
   const p=planWorld63StreetHop({actor:{...a,worldEpoch:from.epoch},accepted,step:{direction:intent.direction,sequence:intent.sequence},world:g.world,topologyVersion:digest,clock:frame});
   const clear=p&&isolatedLocalClearance(g.world,g.table,frame,p);
   if(clear!==true)return fail(clear==='traffic'?'isolated-step-traffic-wait':'isolated-step-blocked');
   // No second remote clock roundtrip: one actual primary-writer sample,
   // immutable anchor/revision + sample verified again at atomic commit.
   // D1 wall elapsed must remain [0,100] ms, never extrapolate a late frame.
   return commit(db,a,session,from,p,frame,this.outer);
  }
  // One bounded *new real* resample only. A discarded frame is never
  // retimed, replayed or passed to commit. Re-run the actual geometry for
  // the replacement frame and keep the original SQL 100ms deadline.
  for(let attempt=0;attempt<2;attempt++){
   const frame=await clock(this.outer,'first');
   if(!frame.ok){if(attempt===0&&frame.retry)continue;return fail(frame.code)}
   if(frame.revision!==from.revision)return fail('isolated-step-clock-revision-changed');
   if(frame.worldMs<from.processed)return fail('isolated-step-clock-before-processed-ms-'+safeAge(from.processed-frame.worldMs));
   const p=planWorld63StreetHop({actor:{...a,worldEpoch:from.epoch},accepted,step:{direction:intent.direction,sequence:intent.sequence},world:g.world,topologyVersion:digest,clock:frame});
   const clear=p&&isolatedLocalClearance(g.world,g.table,frame,p);
   if(clear!==true)return fail(clear==='traffic'?'isolated-step-traffic-wait':'isolated-step-blocked');
   const second=await clock(this.outer,'second');
   if(!second.ok){if(attempt===0&&second.retry)continue;return fail(second.code)}
   const failure=pairProblem(frame,second);
   if(failure){if(attempt===0&&failure.retry)continue;return fail(failure.code)}
   return commit(db,a,session,from,p,frame,this.outer)
  }
  return fail('isolated-step-clock-resample-exhausted')
 }
 async fetch(req){
  if(this.outer.WORLD63_EXCLUSIVE_FAST_WALK!=='latency-fenced-v1'&&!this.outer[isolatedD1ClockAuthority])return super.fetch(req);
  if(this.fencedBusy)return fail('isolated-owner-in-use');
  this.fencedBusy=true;
  try{
   const u=new URL(req.url),intent=u.origin==='https://isolated-motion.internal'&&u.pathname===regionalMotionPath&&!u.search&&req.headers.get('X-Xile-Map-Mode')==='national-63'?await readIntent(req):null;
   if(this.outer[isolatedD1ClockAuthority]){
    // Independent clock is admitted only for existing-foot walking/read.
    // Bus/wait/place/lake and alarms were not migrated to this time domain.
    if(u.origin!=='https://isolated-motion.internal'||u.pathname!==regionalMotionPath||u.search||
      !(req.method==='GET'||(req.method==='POST'&&intent?.op==='step'&&this.outer.WORLD63_EXCLUSIVE_FAST_WALK==='latency-fenced-v1')))
     return fail('isolated-independent-clock-walk-only')
   }
   if(intent?.op==='step'){
    if(Object.keys(intent).length!==3||!nat(intent.sequence)||!['north','east','south','west'].includes(intent.direction))return fail('invalid-intent');
    return await this.fastStep(req,intent)
   }
   return await super.fetch(req)
  }catch{return fail('isolated-step-unavailable')}
  finally{this.fencedBusy=false}
 }
 async alarm(){
  if(this.outer[isolatedD1ClockAuthority]){
   // Independent-clock activation is refused when a lease exists; never
   // open an un-migrated bus door or settle a seat on an independent clock.
   const count=await this.outer.WORLD63_PRIVATE_SIM_DB.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL').first();
   if(count?.n===0)return this.ctx.storage.deleteAlarm();
   return this.ctx.storage.setAlarm(Date.now()+30000);
  }
  if(this.fencedBusy){await this.ctx.storage.setAlarm(Date.now()+1000);return}
  this.fencedBusy=true;try{return await super.alarm()}finally{this.fencedBusy=false}
 }
}
