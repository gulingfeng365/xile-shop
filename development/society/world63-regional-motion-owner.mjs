// Optional single-region owner. No normal release entry imports this module.
// The formal Worker must never start a motion timer in a stateless isolate.
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {readClock} from './worker.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {readWorld63SceneAuthority} from './world63-scene-authority.mjs';
import {municipalRoadHosts} from './world63-municipal-road-ground.mjs';
import {regionalEvidenceConfig,regionalSceneReader} from './world63-regional-scene-composition.mjs';
import {createWorld63MotionHost} from './world63-motion-host.mjs';

export const regionalMotionPath='/api/world/world63/society/private-motion-pilot';
export const regionalMotionName='apricot-north-line-7-private-v1';
const enabled=env=>env?.WORLD63_REGION_MOTION_ROLLOUT==='pilot-approved-v1';
const validId=id=>typeof id==='string'&&id.length>0&&id.length<=128&&!/\s/.test(id);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const reply=(code,status)=>Response.json({ok:false,code},{status,
 headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
function pilotScope(env){
 const uid=env?.WORLD63_MOTION_PILOT_UID,cid=env?.WORLD63_MOTION_PILOT_CID;
 const raw=env?.WORLD63_MOTION_PILOT_GENERATION;
 if(typeof raw!=='string'||!/^[1-9][0-9]*$/.test(raw))return null;
 const generation=Number(raw);
 return validId(uid)&&validId(cid)&&natural(generation)&&generation>0?Object.freeze({uid,cid,generation}):null
}
const operational=env=>enabled(env)&&env.SOCIETY==='enabled'&&
 env.WORLD63_DUAL_PHASE==='cutover-v1'&&env.XILE_DB?.prepare&&
 env.WORLD_CLOCK?.fetch&&env.WORLD63_SCENE_SOURCE?.fetch&&regionalEvidenceConfig(env)&&pilotScope(env);
const same=(a,b)=>a?.uid===b.uid&&a.cid===b.cid&&a.generation===b.generation;
const intentValid=req=>{
 const u=new URL(req.url);
 return u.protocol==='https:'&&u.pathname===regionalMotionPath&&!u.search&&
  req.headers.get('X-Xile-Map-Mode')==='national-63'
};

export function withRegionalMotion(base){
 return {async fetch(req,env,ctx){
  if(new URL(req.url).pathname!==regionalMotionPath)return base.fetch(req,env,ctx);
  if(!enabled(env))return reply('not-open',404);
  if(!operational(env)||!env.WORLD63_REGION_OWNER?.idFromName||!env.WORLD63_REGION_OWNER?.get)
   return reply('owner-unavailable',503);
  if(!intentValid(req))return reply('invalid-intent',400);
  // All requests for the same pilot service go to the same named object.
  // Never select the regional namespace from browser input.
  try{return await env.WORLD63_REGION_OWNER.get(env.WORLD63_REGION_OWNER.idFromName(regionalMotionName)).fetch(req)}
  catch{return reply('owner-unavailable',503)}
 }}
}

// Binding-only request. The provider must commit an exact five-category
// snapshot from its own server-side sources; no cookie or browser position
// is forwarded, and unavailable coverage never becomes empty coverage.
export async function readExternalRegionalSnapshot(env,key){
 try{
  const res=await env.WORLD63_SCENE_SOURCE.fetch(new Request(
   'https://scene.internal/v1/apricot-north/snapshot',{method:'POST',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(key)}));
  if(!res.ok||!res.body)return null;
  const reader=res.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  let size=0,data='';
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>256*1024){await reader.cancel();return null}
   data+=decoder.decode(value,{stream:true})
  }
  return JSON.parse(data+decoder.decode());
 }catch{return null}
}
function buildHost(env,actorScope,roads,current){
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const originRevision=world.busGroundRevision();
 world.syncWorks(roads.records);
 world.municipalInitialGroundDelta=world.busGroundRevision()-originRevision;
 world.currentMunicipalRoads=current;
 return createWorld63MotionHost({world,db:env.XILE_DB,numbers:[7],actorScope,
  readExternalSnapshot:regionalSceneReader(env,world,async key=>{
   const snap=await readExternalRegionalSnapshot(env,key);return snap&&await current(key)?snap:null
  })});
}

// Scheduling is advisory; the actual observation, identity and seat write
// still go through #333's atomic receipt guards. This queries only the
// specifically authorized, current pilot with an active committed lease.
async function pending(env,scope){
 const clock=await readClock(env),epoch=await readWorld63Epoch(env.XILE_DB);
 if(!epoch||clock.protocol!==dualPhaseV1||!natural(clock.revision)||!natural(clock.motionMs))
  return {kind:'uncertain'};
 const id=epoch.request_id+':'+epoch.world_ms;
 const row=await env.XILE_DB.prepare(`SELECT w.version,json_extract(w.body,'$.now') AS processed,
  (SELECT min(r.arrival_phase) FROM world63_confirmed_bus_rides r
   JOIN world63_bus_motion m ON m.lease=r.lease_id AND m.receipt=r.boarding_receipt
   JOIN world63_bus_board_evidence b ON b.lease_id=r.lease_id
   JOIN society_entities p ON p.kind='people' AND p.entity_id=r.uid AND p.revision<=w.version
   LEFT JOIN world63_bus_arrival_windows a ON a.lease_id=r.lease_id
   WHERE r.uid=? AND r.cid=? AND r.generation=? AND r.world_epoch=? AND r.clock_revision=?
    AND r.route_key GLOB 'apricot-city-v2/7/*' AND r.topology_version='apricot-city-v2/verified-frame/1'
    AND r.delivered_motion_ms IS NULL AND a.lease_id IS NULL
    AND json_type(p.body,'$.cid')='text' AND json_extract(p.body,'$.cid')=r.cid
    AND COALESCE(json_type(p.body,'$.generation'),'null') IN ('null','integer','real')
    AND COALESCE(json_extract(p.body,'$.generation'),1)=r.generation
    AND COALESCE(json_type(p.body,'$.deceased'),'null')<>'true'
    AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased') AS due
 FROM society_world w WHERE w.singleton=1`).bind(scope.uid,scope.cid,scope.generation,id,clock.revision).first();
 if(!natural(row?.version)||row.version<1||!natural(row.processed)||row.processed>clock.worldMs||
   (row.due!==null&&(!Number.isFinite(row.due)||row.due<0)))return {kind:'uncertain'};
 if(row.due===null)return {kind:'idle'};
 if(clock.paused)return {kind:'paused'};
 return row.due>clock.motionMs?{kind:'future',delay:Math.ceil(row.due-clock.motionMs)}:{kind:'due'}
}

// This controller is owned by a single named Durable Object. All persistent
// seat/foot/arrival state remains in D1; its storage retains only the alarm.
// An alarm may arrive late or be repeated. Never synthesize elapsed frames;
// a short burst samples the actual clock and requires two real safe samples.
async function armNoLaterThan(storage,at){
 const prior=await storage.getAlarm();
 if(prior===null||prior>at)await storage.setAlarm(at)
}
export class RegionalMotionOwner {
 constructor(ctx,env){
  this.ctx=ctx;this.env=env;this.busy=false;
  this.getHost=municipalRoadHosts(env.XILE_DB,(scope,roads,current)=>buildHost(env,scope,roads,current));
 }
 async schedule({retryDue=false}={}){
  const storage=this.ctx.storage;
  if(!operational(this.env)){await storage.deleteAlarm();return}
  let next;
  try{next=await pending(this.env,pilotScope(this.env))}catch{next={kind:'uncertain'}}
  if(next.kind==='idle'){await storage.deleteAlarm();return}
  // A short, bounded retry only while an actual pending ride may need
  // observation. Unavailable clocks/schemas use a slow retry, no fake ticks.
  const delay=next.kind==='future'?Math.max(40,next.delay):
   next.kind==='due'?(retryDue?1000:40):30000;
  await storage.setAlarm(Date.now()+delay);
 }
 async fetch(req){
  if(!enabled(this.env))return reply('not-open',404);
  if(!operational(this.env))return reply('owner-unavailable',503);
  if(!intentValid(req))return reply('invalid-intent',400);
  if(this.busy)return reply('owner-busy',409);
  this.busy=true;
  try{
   const scope=pilotScope(this.env),actor=await readWorld63SceneAuthority(req,this.env);
   if(!actor.ok||!same(actor.actor,scope))return reply('actor-not-authorized',403);
   // Require the reviewed candidate schema and the current dual-phase head
   // before accepting any operation or creating a recovery alarm.
   if((await pending(this.env,scope)).kind==='uncertain')return reply('owner-unavailable',503);
   const host=await this.getHost(scope);
   if(!host)return reply('owner-unavailable',503);
   // Pre-arm a recovery wake before accepting any mutating action. If this
   // fails, do not admit a seat that cannot be observed after the page closes.
   if(req.method==='POST')await armNoLaterThan(this.ctx.storage,Date.now()+30000);
   const result=await host.handle(req,this.env);
   // A durable wake is armed before returning a successful boarding.
   // A failed scheduling operation must not be represented as a lost seat:
   // the original committed state remains readable and a retry is idempotent.
   try{await this.schedule()}catch{}
   return result;
  }catch{return reply('owner-unavailable',503)}
  finally{this.busy=false}
 }
 async alarm(){
  if(!operational(this.env)){await this.ctx.storage.deleteAlarm();return}
  if(this.busy){await armNoLaterThan(this.ctx.storage,Date.now()+1000);return}
  this.busy=true;
  try{
   const scope=pilotScope(this.env),next=await pending(this.env,scope);
   if(next.kind!=='due'){await this.schedule();return}
   // Arm fallback first so an interrupted alarm cannot silently drop an
   // existing lease. Subsequent successful observations overwrite it.
   await this.ctx.storage.setAlarm(Date.now()+2000);
   const host=await this.getHost(scope);
   if(!host){await this.schedule({retryDue:true});return}
   const cancel=new AbortController();
   let samples=0;
   await host.runContinuous(this.env,{signal:cancel.signal,intervalMs:60,onObservation:r=>{
    if(++samples>=4||r?.opened>0||r?.ok!==true)cancel.abort();
   }});
   await this.schedule({retryDue:true});
  }catch{
   // Platform alarm retry is finite: keep an explicit slow recovery wake.
   await this.ctx.storage.setAlarm(Date.now()+30000);
  }finally{this.busy=false}
 }
}
