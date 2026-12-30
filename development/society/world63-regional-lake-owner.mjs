// Optional controller composition for the SAME named regional DO; not a production binding.
// The transport permission alone never opens lake writes, even for its approved actor.
import {RegionalMotionOwner,regionalMotionName,withRegionalMotion} from './world63-regional-motion-owner.mjs';
import {readMotionHostScene} from './world63-motion-host.mjs';
import {sceneSurface} from './world63-bus-surface.mjs';
import {sessionActor} from './world63-shared-confirmed-bus-seat.mjs';
import {createPrivateLakeService} from './world63-lake-service.mjs';
import {fleet,surveyLine,headway} from '../../site/city2d-apricot-network.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {width} from '../../site/city2d-region.js';
import {flows,createRoadClearance,roadVehicleFootprint} from '../../site/city2d-traffic.js';

export const lakePath='/api/world/world63/lake';
const id=v=>typeof v==='string'&&v.length>0&&v.length<=128&&!/\s/.test(v);
const same=(a,b)=>!!a&&!!b&&a.uid===b.uid&&a.cid===b.cid&&a.generation===b.generation;
const deny=(code,status)=>Response.json({ok:false,code},{status,headers:{'cache-control':'private, no-store','vary':'Cookie'}});
function scope(e){
 if(e?.WORLD63_LAKE_ROLLOUT!=='single-nonfatal-trial-v1'||e.WORLD63_REGION_MOTION_ROLLOUT!=='pilot-approved-v1'||
   e.SOCIETY!=='enabled'||e.WORLD63_DUAL_PHASE!=='cutover-v1'||!e.XILE_DB?.prepare||
   !e.WORLD_CLOCK?.fetch||!e.WORLD63_SCENE_SOURCE?.fetch)return null;
 const uid=e.WORLD63_LAKE_PILOT_UID,cid=e.WORLD63_LAKE_PILOT_CID,raw=e.WORLD63_LAKE_PILOT_GENERATION;
 if(!id(uid)||!id(cid)||typeof raw!=='string'||!/^([1-9]\d*)$/.test(raw)||!Number.isSafeInteger(Number(raw))||
   uid!==e.WORLD63_MOTION_PILOT_UID||cid!==e.WORLD63_MOTION_PILOT_CID||raw!==e.WORLD63_MOTION_PILOT_GENERATION)return null;
 return {uid,cid,generation:Number(raw)}
}
function valid(req){
 const u=new URL(req.url);
 return u.protocol==='https:'&&u.pathname===lakePath&&!u.search&&req.headers.get('X-Xile-Map-Mode')==='national-63'
}
export function withRegionalLakeMotion(base){
 const transit=withRegionalMotion(base);
 return {async fetch(req,env,ctx){
  if(new URL(req.url).pathname!==lakePath)return transit.fetch(req,env,ctx);
  if(!scope(env))return deny('lake-not-open',404);
  if(!valid(req))return deny('invalid-intent',400);
  const ns=env.WORLD63_REGION_OWNER;
  if(!ns?.idFromName||!ns?.get)return deny('owner-unavailable',503);
  try{return await ns.get(ns.idFromName(regionalMotionName)).fetch(req)}catch{return deny('owner-unavailable',503)}
 }}
}
// #343's external contract accounts for traffic outside the private scheduled fleet.
// Do not infer a clear park from a timetable alone. Layer #343's civic bodies,
// #340's actual committed feet, and this deployed pilot's own line 7 on that snapshot.
function regionalLakeSurface({world,readSnapshot},env,trial){
 const rev=world.busGroundRevision?.()??0;
 const survey=surveyLine(world,apricotLines[6]);let row;
 do row=survey.next();while(!row.done);
 const table=row.value;
 if(!table||!Number.isFinite(table.policy.period)||table.policy.period<=0)return null;
 const tiles=[];
 for(let i=coreI;i<=coreI+2;i++)for(let j=coreJ;j<=coreJ+2;j++){
  const tile=world.at(i*width+width/2,streetTop(j)+343);
  if(!tile||tile.x!==i*width||tile.y!==streetTop(j))return null;
  tiles.push(tile);
 }
 const bodyOf=v=>({...roadVehicleFootprint(v),kind:v.bus?'bus':'car',level:'surface'});
 const read=sceneSurface(readSnapshot);
 return async (f,vehicle)=>{
  if(vehicle!==null||!same(scope(env),trial)||!same(f.actor,trial)||(world.busGroundRevision?.()??0)!==rev)return null;
  const s=await read(f,null);
  if(!s||!same(scope(env),trial)||(world.busGroundRevision?.()??0)!==rev)return null;
  const cars=fleet(table,f.clock.motionMs,rev);
  if(cars.length!==Math.ceil(table.policy.period/headway))return null;
  const core=s.bodies.concat(cars.map(bodyOf)),t=f.clock.motionMs;
  const ambient=tiles.flatMap(tile=>flows(tile,t));
  const lanes=createRoadClearance()(ambient,core,t,bodyOf,null,world);
  // Reserve both nominal and road-clearance samples. Never free space simply
  // because evaluating a lake sample induced a lane-yield displacement.
  return {...s,bodies:core.concat(ambient.map(bodyOf),lanes.map(bodyOf))};
 }
}

export class RegionalMotionWithLake extends RegionalMotionOwner{
 constructor(ctx,env){super(ctx,env);this.lakeHost=null;this.lake=null;this.lakeSurface=null;this.lakeScope=null;this.lakeTask=null;this.lakeRequest=false}
 async getLake(trial){
  // Ask the existing owner. Never re-create a bus provider or a static map
  // here: a road revision/parking/other-source change must apply to both.
  if(this.lakeTask&&same(this.lakeScope,trial))return this.lake;
  const host=await this.getHost(trial),scene=readMotionHostScene(host);
  if(!scene)return null;
  if(host!==this.lakeHost||!same(this.lakeScope,trial)){
   if(this.lakeTask)return null;
   this.lakeHost=host;this.lakeScope=trial;
   const readSurface=regionalLakeSurface(scene,this.env,trial);
   this.lakeSurface=readSurface;
   this.lake=readSurface&&createPrivateLakeService({world:scene.world,db:this.env.XILE_DB,trial,readSurface,
    sessionActor:async(req,e)=>same(scope(e),trial)?sessionActor(req,e):{ok:false}});
  }
  return this.lake
 }
 async fetch(req){
  if(new URL(req.url).pathname!==lakePath){
   if(this.lakeRequest||this.lakeTask)return deny('lake-owner-active',409);
   return super.fetch(req)
  }
  const trial=scope(this.env);
  if(!trial)return deny('lake-not-open',404);
  if(!valid(req))return deny('invalid-intent',400);
  if(this.busy||this.lakeRequest)return deny('owner-busy',409);
  this.lakeRequest=true;
  try{
   const a=await sessionActor(req,this.env);
   if(!a.ok||!same(a,trial))return deny('actor-not-authorized',403);
   const handle=await this.getLake(trial);
   if(!handle)return deny('surface-unavailable',503);
   if(req.method==='POST'&&!this.lakeTask){
    // Do not acknowledge a new movement run (or ask the world process to
    // evaluate a tick) when this regional scene cannot yet serve the actor.
    // A running actor can always disconnect; all actual writes recheck.
    const f={actor:trial,clock:a.clock,epoch:a.epoch,expectedVersion:a.expectedVersion};
    if(!await this.lakeSurface(f,null))return deny('surface-unavailable',503);
   }
   return await handle(req,this.env,{waitUntil:promise=>{
    // An older disconnect task may unwind after a subsequent request starts.
    // Release only its own reservation. Never persist session tokens in the DO.
    const token={};this.lakeTask=token;
    const tracked=promise.finally(()=>{if(this.lakeTask===token)this.lakeTask=null});
    this.ctx.waitUntil(tracked);
   }});
  }catch{return deny('lake-unavailable',503)}
  finally{this.lakeRequest=false}
 }
 async alarm(){
  if(this.lakeRequest||this.lakeTask){
   // Alarm delivery has consumed the prior wake. Re-arm only a pre-existing
   // transit alarm while the authenticated water cursor has the shared lane.
   await this.ctx.storage.setAlarm(Date.now()+1000);return
  }
  return super.alarm()
 }
}
