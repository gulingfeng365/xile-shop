// Single dated operator event on the existing private owner Worker, not an HTTP
// handler. Intended only for the rebuilt near-shore pilot; the normal registrar
// and original transit object's selection and storage remain unchanged.
import {declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {independentIsolatedClockEnv,isolatedD1ClockAuthority} from './world63-isolated-independent-clock.mjs';
import {isolatedLocalClearance} from './world63-exclusive-latency-step.mjs';
import {hash} from './worker.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {width} from '../../site/city2d-region.js';
import {blocker,lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {fleet} from '../../site/city2d-apricot-network.js';

export const shore=Object.freeze({domain:'qa-isolated-lake-20261225-scene',uid:'qa-isolated-lake-20261225-user',
 cid:'qa-isolated-lake-20261225-life',generation:1,kind:'QA_SHORE_START_NOT_BIRTH_NOT_TRAVEL'});
const scene='lake-20261225-v1',once='owner-approved-shore-v1';
const transitName='apricot-north-exclusive-v1',lakeName='apricot-north-exclusive-lake-qa-v1';
const wall="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
const failure=code=>({ok:false,code});
export function isolatedOwnerName(env){
 const name=env.WORLD63_ISOLATED_SCENE_DOMAIN,mode=env.WORLD63_ISOLATED_SHORE_SCENE;
 if(name===shore.domain)return mode===scene?lakeName:null;
 return mode?null:transitName
}
export function shoreSchedule(time){
 if(typeof time!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:00\.000Z$/.test(time))return null;
 const d=new Date(time);if(!Number.isFinite(+d)||d.toISOString()!==time)return null;
 return d.getUTCMinutes()+' '+d.getUTCHours()+' '+d.getUTCDate()+' '+(d.getUTCMonth()+1)+' *'
}
const envReady=e=>e.WORLD63_EXCLUSIVE_ROLLOUT==='single-pilot-isolated-v1'&&!e.XILE_DB&&
 e.WORLD63_ISOLATED_CLOCK_ROLLOUT==='independent-d1-wall-v1'&&
 e.WORLD63_ISOLATED_LAKE_ROLLOUT==='independent-d1-lake-v1'&&
 isolatedOwnerName(e)===lakeName&&e.WORLD63_PRIVATE_SIM_DB?.prepare&&e.WORLD63_ISOLATED_SCENE_DB?.prepare&&
 e.WORLD63_PRIVATE_SIM_DB!==e.WORLD63_ISOLATED_SCENE_DB&&e.WORLD_CLOCK?.fetch;
function candidate(g){
 const [cx,cy,rx,ry]=parkLakeSurface,x=(coreI+1)*width+cx,y=streetTop(coreJ+1)+cy,park=g.world.at(x,y);
 if(!park?.lake)return null;
 // Find a dry cardinal shoreline start 2..8 units from the actual painted
 // water, with an obstacle-free cardinal segment into the shallows.
 for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
  for(let offset=2;offset<=8;offset++){
   const r=dx?rx:ry,p={x:x+dx*(r+offset),y:y+dy*(r+offset)},d={x:p.x-dx*(offset+4),y:p.y-dy*(offset+4)};
   if(g.world.at(p.x,p.y)!==park||lakeFooting(park,p.x,p.y)||blocker('street',p.x,p.y,g.world,true)||
      pedestrianRoadPlace(park,p.x,p.y)||lakeFooting(park,d.x,d.y)?.kind!=='shore')continue;
   if(Array.from({length:offset+5},(_,i)=>!blocker('street',p.x-dx*i,p.y-dy*i,g.world,true,true)).every(Boolean))
    return {p,d,direction:dy===1?'north':dy===-1?'south':dx===1?'west':'east'};
  }
 }
 return null
}

const presentSQL=`SELECT r.id,r.provenance AS kind,r.x,r.y FROM isolated_qa_shore_start r
 JOIN isolated_motion_identity i ON i.singleton=r.singleton AND i.domain=r.domain AND i.uid=r.uid AND i.cid=r.cid AND i.generation=r.generation
 JOIN world63_birth_motion_origin b ON b.uid=r.uid AND b.cid=r.cid AND b.world_epoch=r.epoch AND b.registration=r.registration
 JOIN world63_bus_motion m ON m.uid=i.uid AND m.cid=i.cid AND m.generation=i.generation AND m.world_epoch=r.epoch
 WHERE r.singleton=1 AND r.domain=? AND r.uid=? AND r.cid=? AND r.provenance=? AND r.generation=1
 AND m.topology=r.topology AND m.revision=r.revision AND (m.seq>0 OR (m.seq=0 AND m.receipt=r.id AND m.x=r.x AND m.y=r.y))
 AND b.x=7948180 AND b.y=8328836`;
async function receipt(db){return db.prepare(presentSQL).bind(shore.domain,shore.uid,shore.cid,shore.kind).first()}
export function withShoreProvenance(controller,env){
 if(env.WORLD63_ISOLATED_SCENE_DOMAIN!==shore.domain&&!env.WORLD63_ISOLATED_SHORE_SCENE)return controller;
 return {async fetch(req){
  const part=envReady(env)&&await receipt(env.WORLD63_PRIVATE_SIM_DB);
  if(!part)return Response.json(failure('isolated-shore-start-required'),{status:409});
  const res=await controller.fetch(req),data=await res.json();
  return Response.json({...data,scenarioOrigin:{kind:part.kind,x:part.x,y:part.y,receipt:part.id}},{headers:res.headers,status:res.status})
 }}
}
const writerSQL=`WITH writer AS MATERIALIZED(SELECT ${wall} AS at)
   INSERT INTO isolated_qa_shore_start SELECT 1, ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,writer.at FROM writer
   JOIN isolated_clock_physical_sample s ON s.singleton=1 AND s.sample_id=? AND s.wall_ms=? AND s.motion_ms=? AND s.world_ms=?
   JOIN isolated_clock_anchor a ON a.singleton=1 AND s.domain=a.domain AND s.epoch=a.epoch AND s.revision=a.revision
   JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=a.domain AND i.uid=? AND i.cid=? AND i.generation=1
   JOIN world63_birth_motion_origin b ON b.uid=i.uid AND b.cid=i.cid AND b.world_epoch=a.epoch AND b.x=7948180 AND b.y=8328836 AND b.registration=?
   JOIN society_world w ON w.singleton=1 AND w.version=? AND json_extract(w.body,'$.works') IS ?
   JOIN society_entities person ON person.kind='people' AND person.entity_id=i.uid AND person.body=? AND person.revision<=w.version
   WHERE s.domain=? AND s.epoch=? AND s.revision=? AND writer.at BETWEEN s.wall_ms AND s.wall_ms+100
   AND s.motion_ms=a.anchor_motion_ms+s.wall_ms-a.anchor_wall_ms
   AND s.world_ms=a.anchor_world_ms+CAST((s.wall_ms-a.anchor_wall_ms)*a.rate AS INTEGER)
   AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
   AND NOT EXISTS(SELECT 1 FROM shop_admins) AND NOT EXISTS(SELECT 1 FROM world63_bus_motion)
   AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides)
   AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=i.uid)
   AND NOT EXISTS(SELECT 1 FROM sessions) AND NOT EXISTS(SELECT 1 FROM isolated_login_grants)
   AND NOT EXISTS(SELECT 1 FROM users WHERE balance<>0)
   AND NOT EXISTS(SELECT 1 FROM bank_accounts WHERE deposit<>0 OR frozen<>0)
   AND NOT EXISTS(SELECT 1 FROM wallet_ledger) AND NOT EXISTS(SELECT 1 FROM bank_events)
   AND NOT EXISTS(SELECT 1 FROM orders)
   AND length(json_extract(person.body,'$.cid'))>0 AND json_extract(person.body,'$.cid')=i.cid
   AND json_extract(person.body,'$.generation')=1 AND json_extract(person.body,'$.health')=100
   AND json_extract(person.body,'$.vitals.natural')=30
   AND EXISTS(SELECT 1 FROM isolated_bootstrap_marker WHERE singleton=1 AND scope='simulation:'||i.domain)
   AND NOT EXISTS(SELECT 1 FROM isolated_qa_shore_start)
   AND COALESCE(json_type(w.body,'$.assemblies'),'array')='array'
   AND COALESCE(json_array_length(w.body,'$.assemblies'),0)=0
   AND COALESCE(json_type(w.body,'$.couriers'),'array')='array'
   AND COALESCE(json_array_length(w.body,'$.couriers'),0)=0
   RETURNING id,committed_wall-sampled_wall AS elapsed`;
// Cloudflare ScheduledController may report an event timestamp within the
// configured minute rather than its exact :00 millisecond. Match the same
// UTC minute and canonical five-field cron, never another date/year/minute.
function canonicalShoreCron(value){
 if(typeof value!=='string'||value.length>48)return null;
 const fields=value.trim().split(/\s+/);
 if(fields.length!==5||fields[4]!=='*'||!fields.slice(0,4).every(x=>/^\d{1,2}$/.test(x)))return null;
 const [minute,hour,day,month]=fields.map(Number);
 if(minute>59||hour>23||day<1||day>31||month<1||month>12)return null;
 return [minute,hour,day,month,'*'].join(' ')
}
// Enumerated refusal only: no event payload, bindings, credentials or player
// details are logged. Exact armed but malformed events must not look successful.
export function scheduledShoreGateFailure(event,raw,now=Date.now()){
 if(!envReady(raw))return 'isolated-environment';
 if(raw.WORLD63_ISOLATED_SHORE_ONCE!==once)return 'once-not-armed';
 const configured=raw.WORLD63_ISOLATED_SHORE_START_UTC,cron=shoreSchedule(configured);
 if(!cron)return 'configured-minute';
 const minute=Date.parse(configured);
 if(canonicalShoreCron(event?.cron)!==cron)return 'cron-mismatch';
 if(!Number.isSafeInteger(event.scheduledTime))return 'event-time-invalid';
 if(event.scheduledTime<minute||event.scheduledTime>=minute+60000)return 'event-minute-mismatch';
 if(!Number.isSafeInteger(now)||now<event.scheduledTime||now>minute+300000)return 'delivery-window';
 return null
}
export function scheduledShoreAuthorized(event,raw,now=Date.now()){
 return scheduledShoreGateFailure(event,raw,now)===null
}
export async function scheduledShoreStart(event,raw,now=Date.now()){
 if(!scheduledShoreAuthorized(event,raw,now))return failure('disabled-or-not-scheduled');
 const db=raw.WORLD63_PRIVATE_SIM_DB,reg=raw.WORLD63_ISOLATED_SCENE_DB;
 const [head,manifest]=await Promise.all([
  db.prepare(`SELECT w.version,json_extract(w.body,'$.works') works,b.registration,b.world_epoch,p.body AS person FROM society_world w
   JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=? AND i.uid=? AND i.cid=? AND i.generation=1
   JOIN world63_birth_motion_origin b ON b.uid=i.uid AND b.cid=i.cid AND b.x=7948180 AND b.y=8328836
   JOIN society_entities p ON p.kind='people' AND p.entity_id=i.uid AND p.revision<=w.version
   JOIN isolated_bootstrap_marker z ON z.singleton=1 AND z.scope='simulation:'||i.domain
   WHERE w.singleton=1 AND NOT EXISTS(SELECT 1 FROM isolated_qa_shore_start)
   AND NOT EXISTS(SELECT 1 FROM world63_bus_motion) AND NOT EXISTS(SELECT 1 FROM sessions)
   AND NOT EXISTS(SELECT 1 FROM isolated_login_grants) AND NOT EXISTS(SELECT 1 FROM users WHERE balance<>0)`)
   .bind(shore.domain,shore.uid,shore.cid).first(),
  reg.prepare(`SELECT m.roster FROM isolated_scene_manifest m JOIN isolated_scene_head h ON h.singleton=m.singleton
   JOIN isolated_bootstrap_marker z ON z.singleton=m.singleton AND z.scope='registry:'||m.domain
   WHERE m.singleton=1 AND m.domain=? AND m.owner_id='apricot-north-exclusive-v1' AND h.version=0 AND h.frame IS NULL
   AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE name IN ('users','isolated_motion_identity','world63_bus_motion'))
   AND 2=(SELECT count(*) FROM sqlite_master WHERE type='trigger' AND tbl_name='isolated_scene_manifest'
    AND name IN ('isolated_scene_manifest_update','isolated_scene_manifest_delete'))`).bind(shore.domain).first()]);
 if(!head||!manifest||!head.registration)return failure('not-fresh-isolated-scene');
 const person=JSON.parse(head.person);
 if(person.cid!==shore.cid||person.generation!==1||person.health!==100||person.vitals?.natural!==30||
    !person.bag||Object.keys(person.bag).length||person.deceased||person.role||person.work||person.firm)return failure('not-blank-pilot');
 const roads=await readMunicipalRoadGround(db),g=roads&&declaredIsolatedRoster(roads);
 if(!g||head.world_epoch!==roads.epoch||head.version!==roads.version||manifest.roster!==JSON.stringify(g.roster))
  return failure('road-or-fleet-mismatch');
 const c=candidate(g);
 if(c?.p.x!==7844340||c.p.y!==8347984||c.direction!=='north')return failure('shore-geometry-changed');
 const digest=await hash(JSON.stringify(['apricot-city-v2/verified-frame/1',g.world.busGroundRevision(),apricotLines,apricotTiming]));
 const clock=independentIsolatedClockEnv(raw)[isolatedD1ClockAuthority];
 for(let attempt=0;attempt<2;attempt++){
  const frame=await clock.samplePhysical(),proof=frame?.d1Proof;
  if(!proof||proof.domain!==shore.domain||proof.epoch!==head.world_epoch)return failure('clock-scope');
  if(JSON.stringify(fleet(g.table,frame.motionMs,g.world.busGroundRevision()).map(v=>v.vehicleId).sort())!==JSON.stringify(g.ids)||
     [c.p,c.d].some(next=>isolatedLocalClearance(g.world,g.table,frame,{expected:c.p,next})!==true))return failure('shore-occupied');
  const hit=await db.prepare(writerSQL).bind(
   'qa-shore-start:'+crypto.randomUUID(),shore.kind,shore.domain,shore.uid,shore.cid,1,head.world_epoch,digest,frame.revision,
   head.version,head.registration,c.p.x,c.p.y,proof.sampleId,frame.motionMs,frame.worldMs,frame.serverMs,
   proof.sampleId,frame.serverMs,frame.motionMs,frame.worldMs,shore.uid,shore.cid,head.registration,head.version,head.works,head.person,
   shore.domain,head.world_epoch,frame.revision).first();
  if(hit){const r=await receipt(db);return r?.id===hit.id?{ok:true,scenarioOrigin:{kind:r.kind,x:r.x,y:r.y,receipt:r.id},elapsedMs:hit.elapsed}:failure('receipt-readback')}
 }
 return failure('guarded-first-foot-not-committed')
}
