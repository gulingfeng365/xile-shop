// A deliberately closed single-role test world. No regular website routes,
// credentials, balances or formal positions are imported. The only exposed
// movement interface is the existing authenticated private motion/lake owner.
import {RegionalMotionWithLake,lakePath} from './world63-regional-lake-owner.mjs';
import {readClock} from './worker.mjs';
import {regionalMotionPath,readExternalRegionalSnapshot} from './world63-regional-motion-owner.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {enrolledSceneStates} from './world63-scene-sweep.mjs';
import {commitIsolatedScene} from './world63-private-scene-source.mjs';
import {registerIsolatedFirstPlacement,verifyIsolatedFirstPlacement} from './world63-isolated-first-placement.mjs';
import source from './world63-private-scene-source.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {surveyLine,fleet} from '../../site/city2d-apricot-network.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {extended} from '../../site/city2d-catalog.js';

const fail=(code,status=409)=>Response.json({ok:false,code},{status,headers:{'Cache-Control':'private, no-store'}});
const same=(a,b)=>a&&b&&a.uid===b.uid&&a.cid===b.cid&&a.generation===b.generation;
const fields=['epoch','revision','worldVersion','motionMs','worldMs','vehicleId'];
const validId=s=>typeof s==='string'&&s.length>0&&s.length<=128&&!/\s/.test(s);
const nat=n=>Number.isSafeInteger(n)&&n>=0;

// Establish the exact roster from the SAME real survey and catalog as the
// transport owner, not caller supplied seat counts or vehicle IDs.
export function declaredIsolatedRoster(roads){
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});world.syncWorks(roads.records);
 const walk=surveyLine(world,apricotLines[6]);let next;do next=walk.next();while(!next.done);
 const table=next.value,capacity=extended.find(r=>r[4]==='v-city')?.[5];
 if(!table||!nat(capacity)||capacity===0)return null;
 const ids=fleet(table,0,world.busGroundRevision()).map(v=>v.vehicleId).sort();
 if(ids.length!==5||new Set(ids).size!==5)return null;
 const roster=[{id:'owner-pilot',kind:'person'}],states=[{id:'owner-pilot',kind:'person',state:'offstage'}];
 for(const id of ids){
  // These buses are outside the EXTERNAL registry: the actual regional
  // owner constructs their real poses and reserves the scheduled riders.
  roster.push({id,kind:'vehicle'});states.push({id,kind:'vehicle',state:'offstage'});
  for(let i=1;i<=capacity;i++){
   const seatId='v-city:'+i,sid=id+':'+seatId;
   roster.push({id:sid,kind:'seat'});
   // External occupants cannot exist in this one-user private domain.
   // Actual lease and scheduled on-board NPC quota remain in the owner.
   states.push({id:sid,kind:'seat',state:'free',vehicleId:id,seatId});
  }
 }
 return {world,table,roster,states,ids}
}
async function domain(env){
 if(env?.WORLD63_EXCLUSIVE_ROLLOUT!=='single-pilot-isolated-v1'||env.XILE_DB||
  !validId(env.WORLD63_ISOLATED_SCENE_DOMAIN)||!env.WORLD63_PRIVATE_SIM_DB?.prepare||
  !env.WORLD63_ISOLATED_SCENE_DB?.prepare||env.WORLD63_PRIVATE_SIM_DB===env.WORLD63_ISOLATED_SCENE_DB||
  !env.WORLD_CLOCK?.fetch)return null;
 const db=env.WORLD63_PRIVATE_SIM_DB,mark=await db.prepare('SELECT domain,uid,cid,generation FROM isolated_motion_identity WHERE singleton=1').first();
 if(mark?.domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN||!validId(mark.uid)||!validId(mark.cid)||!nat(mark.generation)||!mark.generation)return null;
 // No actual other account or player instance may be present in this owned
 // world. The cloned society's scheduled/civic actors remain modeled by the
 // existing upstream owner (#343), never general browser-based people.
 const row=await db.prepare(`SELECT
  (SELECT count(*) FROM users) AS users,(SELECT count(*) FROM society_entities WHERE kind='people') AS people,
  (SELECT count(*) FROM shop_admins) AS admins,
  (SELECT body FROM society_entities WHERE kind='people' AND entity_id=?) AS person,
  (SELECT count(*) FROM world63_bus_motion WHERE uid<>? OR cid<>? OR generation<>?) AS foreign_motion,
  (SELECT count(*) FROM world63_confirmed_bus_rides WHERE uid<>? OR cid<>? OR generation<>?) AS foreign_seat`)
  .bind(mark.uid,mark.uid,mark.cid,mark.generation,mark.uid,mark.cid,mark.generation).first();
 const person=JSON.parse(row?.person??'null');
 if(row?.users!==1||row.people!==1||row.admins!==0||row.foreign_motion!==0||row.foreign_seat!==0||
  person?.cid!==mark.cid||(person.generation??1)!==mark.generation||person.deceased||
  person.caravan||person.serverDrive||person.ride||person.railJourney||person.metro2Journey||person.tram||person.coastRide)return null;
 return {domain:mark.domain,uid:mark.uid,cid:mark.cid,generation:mark.generation}
}
async function currentMotion(db,k,a){
 // The exact committed private physical cursor and seat exist in the actual
 // regional D1 tables. An explicit unplaced actor is distinct from a foot.
 const w=await db.prepare(`SELECT w.version,m.seq,m.receipt,m.x,m.y,m.lease,m.motion_ms,m.world_ms,m.revision,
  r.lease_id,r.vehicle_id,r.seat_id,r.delivered_motion_ms,
  json_extract(p.body,'$.health') AS health,json_extract(p.body,'$.sceneHazard.lakeAssist.receipt') AS rescue
 FROM society_world w JOIN society_entities p ON p.kind='people' AND p.entity_id=? AND p.revision<=w.version
 LEFT JOIN world63_bus_motion m ON m.uid=p.entity_id AND m.cid=? AND m.generation=? AND m.world_epoch=?
 LEFT JOIN world63_confirmed_bus_rides r ON r.lease_id=m.lease
 WHERE w.singleton=1 AND w.version=?`).bind(a.uid,a.cid,a.generation,k.epoch,k.worldVersion).first();
 if(!w)return null;
 if(w.seq!==null&&(!nat(w.seq)||typeof w.receipt!=='string'||w.motion_ms>k.motionMs||w.world_ms>k.worldMs||w.revision!==k.revision||
   (w.lease?(w.lease_id!==w.lease||w.delivered_motion_ms!==null||!validId(w.vehicle_id)||!validId(w.seat_id)):
    !Number.isFinite(w.x)||!Number.isFinite(w.y))))return null;
 if(!Number.isFinite(w.health)||w.health<1)return null;
 return {...w}
}
function privateEnv(outer,a){
 return {XILE_DB:outer.WORLD63_PRIVATE_SIM_DB,WORLD_CLOCK:outer.WORLD_CLOCK,SOCIETY:'enabled',
  WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_REGION_MOTION_ROLLOUT:'pilot-approved-v1',WORLD63_MOTION_PILOT_UID:a.uid,
  WORLD63_MOTION_PILOT_CID:a.cid,WORLD63_MOTION_PILOT_GENERATION:String(a.generation),
  WORLD63_LAKE_ROLLOUT:'single-nonfatal-trial-v1',WORLD63_LAKE_PILOT_UID:a.uid,
  WORLD63_LAKE_PILOT_CID:a.cid,WORLD63_LAKE_PILOT_GENERATION:String(a.generation),
  WORLD63_SCENE_SOURCE_MODE:'isolated-owner-v1',WORLD63_ISOLATED_SCENE_DOMAIN:a.domain,
  WORLD63_ISOLATED_SCENE_DB:outer.WORLD63_ISOLATED_SCENE_DB};
}
function sameFrame(frame,k){return frame&&fields.every(f=>frame.key[f]===(f==='vehicleId'?null:k[f]))}
export class ExclusiveIsolatedMotionOwner{
 constructor(ctx,env){this.ctx=ctx;this.outer=env;this.a=null;this.controller=null;this.catalog=null}
 async init(){
  const approved=await domain(this.outer);
  if(!approved||this.a&&(!same(this.a,approved)||this.a.domain!==approved.domain))return false;
  if(this.controller)return true;
  this.a=approved;const env=privateEnv(this.outer,approved),registry=env.WORLD63_ISOLATED_SCENE_DB;
  // Survey before the first observation clock is sampled. A cold compile
  // must never cause a late source to backfill an elapsed door window.
  const initialGround=await readMunicipalRoadGround(env.XILE_DB);
  const initial=initialGround&&declaredIsolatedRoster(initialGround);
  if(!initial)return false;
  this.catalog={...initial,signature:initialGround.signature};
  registerIsolatedFirstPlacement(env,(actor,origin)=>verifyIsolatedFirstPlacement(env,actor,origin,
   this.catalog,approved,()=>domain(this.outer)));
  env.WORLD63_SCENE_SOURCE={fetch:async request=>{
   try{
    if(request.headers.has('cookie')||new URL(request.url).pathname!=='/v1/apricot-north/snapshot'||
      !same(await domain(this.outer),approved))return fail('isolated-domain-invalid');
    const k=await request.json(),roads=await readMunicipalRoadGround(env.XILE_DB,k);
    if(!roads)return fail('isolated-ground-missing');
    const actor=await currentMotion(env.XILE_DB,k,approved);if(!actor)return fail('isolated-actor-unconfirmed');
    if(!this.catalog||this.catalog.signature!==roads.signature){
     const catalog=declaredIsolatedRoster(roads);if(!catalog)return fail('isolated-fleet-invalid');
     this.catalog={...catalog,signature:roads.signature};
    }
    const m=await registry.prepare('SELECT roster FROM isolated_scene_manifest WHERE singleton=1 AND domain=?').bind(approved.domain).first();
    const states=m&&enrolledSceneStates(this.catalog,m.roster,k,this.outer.WORLD63_ISOLATED_TRAFFIC==='manifest-v1');
    if(!states)return fail('isolated-roster-mismatch');
    const buses=fleet(this.catalog.table,k.motionMs,this.catalog.world.busGroundRevision());
    const objects=buses.map(v=>v.vehicleId).sort();
    // Same CAS as the foot/seat receipt. The fleet already contributes these
    // bodies to clearance, so never add them again as external obstacles.
    const evidence={...actor,transit:buses.map(v=>({id:v.vehicleId,...roadVehicleFootprint(v),level:'surface'}))};
    if(JSON.stringify(objects)!==JSON.stringify(this.catalog.ids))return fail('isolated-fleet-discontinuous');
    const row=await registry.prepare('SELECT version,frame FROM isolated_scene_head WHERE singleton=1').first();
    if(!row)return fail('missing-frame-head');
    const prior=row.frame&&JSON.parse(row.frame);
    if(!sameFrame(prior,k)){
     const committed=await commitIsolatedScene(env,{key:{...k,vehicleId:null},version:row.version,
      states,groundSignature:roads.signature,ownerEvidence:evidence});
     if(!committed)return fail('isolated-frame-unconfirmed');
    }else if(JSON.stringify(prior.ownerEvidence)!==JSON.stringify(evidence))return fail('changed-actor-frame');
    // This translation is private, server-local, and only reachable from
    // the explicitly closed single-account host. No public #347 route is changed.
    const result=await source.fetch(new Request('https://scene.internal/v1/isolated-apricot-north/snapshot',{
     method:'POST',headers:{'Content-Type':'application/json','X-Xile-Isolated-Scene':approved.domain},body:JSON.stringify(k)
    }),env);
    const after=await currentMotion(env.XILE_DB,k,approved);
    return JSON.stringify(after)===JSON.stringify(actor)&&same(await domain(this.outer),approved)?result:fail('changed-actor-frame');
   }catch{return fail('isolated-source-unavailable',503)}
  }};
  if(this.outer.WORLD63_ISOLATED_TRAFFIC==='manifest-v1'){
   const manifest=await registry.prepare('SELECT roster FROM isolated_scene_manifest WHERE singleton=1 AND domain=?').bind(approved.domain).first();
   if(!manifest||!enrolledSceneStates(this.catalog,manifest.roster,{motionMs:0,epoch:initialGround.epoch},true))return false;
   this.segments=JSON.parse(manifest.roster).slice(this.catalog.roster.length).flatMap(s=>s.segment?[s.segment]:[]);
  }
  this.controller=new RegionalMotionWithLake(this.ctx,env);
  return true
 }
 // Share the regional alarm with the bus. Only shorten its deadline.
 // A delayed wake samples the current clock once, never a fabricated backlog.
 async trafficWake(sample){
  if(!this.segments?.length)return;
  const {storage}=this.ctx,owner=this.controller,env=owner.env;
  const arm=async delay=>{
   const prior=await storage.getAlarm(),at=Date.now()+delay;
   if(prior===null||prior>at)await storage.setAlarm(at);
  };
  try{
   const clock=await readClock(env);
   if(clock.paused||!nat(clock.motionMs))return arm(30000);
   const now=clock.motionMs;
   const pending=this.segments.filter(s=>s.end>now);
   const active=pending.some(s=>s.start<=now);
   const next=active?200:Math.min(...pending.map(s=>s.start-now));
   if(sample){
    if(owner.busy||owner.lakeTask||owner.lakeRequest)return arm(1000);
    const roads=await readMunicipalRoadGround(env.XILE_DB);
    if(!roads)return arm(30000);
    const result=await readExternalRegionalSnapshot(env,{epoch:roads.epoch,revision:clock.revision,
     worldVersion:roads.version,motionMs:now,worldMs:clock.worldMs,vehicleId:null});
    if(!result?.complete)return arm(2000);
   }
   if(Number.isFinite(next))await arm(Math.max(40,next));
  }catch{await arm(30000)}
 }
 async fetch(req){
  try{
   const u=new URL(req.url);
   if(u.origin!=='https://isolated-motion.internal'||![lakePath,regionalMotionPath].includes(u.pathname)||u.search)return fail('not-open',404);
   if(!await this.init())return fail('isolated-not-open',404);
   const result=await this.controller.fetch(req);
   if(result.ok)await this.trafficWake(false);
   return result
  }catch{return fail('isolated-owner-unavailable',503)}
 }
 async alarm(){
  if(await this.init()){
   await this.controller.alarm();
   return this.trafficWake(true);
  }
  return this.ctx.storage.deleteAlarm()
 }
}
