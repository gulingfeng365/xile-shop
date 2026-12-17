// Private, read-only nominal schedule observer. Not an occupancy provider,
// fare receipt, movement authorizer, HTTP handler, or proof of a live frame.
import {readClock} from './worker.mjs';
import {readState} from './storage.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {validWorld63} from './world63-boundary.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {region,simulate,width,originY,column,row} from '../../site/city2d-region.js';
import {expand,districts} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {coreX,coreY,national,placeBlock} from '../../site/city2d-grid.js';
import {silverBusAt,silverBusSchedule,silverBusStops} from '../../site/city2d-traffic-clock.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';

const originStops=[districts.find(([name])=>name===silverBusStops[0]),[silverBusStops[1],...placeBlock(0,1,0)]];
const validInt=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b)=>a?.request_id===b?.request_id&&a?.world_ms===b?.world_ms;
const fail=code=>({ok:false,code});
const motionOK=c=>c?.protocol===dualPhaseV1&&!c.paused&&validInt(c.motionMs)&&validInt(c.revision);
let surveyed;
function geometry(){
 if(surveyed)return surveyed;
 if(!national||originStops.some(x=>!x))return null;
 const world=region(simulate(0));
 const center=world.at(coreX,coreY);
 if(!center)return null;
 center.stops={...streetStops};
 expand(world,0,()=>{});
 const points=originStops.map(([name,i,j])=>{
  const tile=world.at(i*width,originY(j));
  if(!tile||column(tile.x)!==i||row(tile.y)!==j)return null;
  const [x,doorY]=tile.stops[tile.key?'stop'+tile.key:'bus']??[];
  if(![x,doorY].every(Number.isFinite)||blocker('street',x,doorY,world,true))return null;
  const center=tile.y+280+(tile.dy||0);
  return {name,x,y:center+(doorY<center?-24:24),doorY};
 });
 return points.every(Boolean)?surveyed={world,points}:null;
}
const geometryKey=g=>JSON.stringify(['silver-bus-published-v1',silverBusSchedule,g.points.map(p=>[p.name,p.x,p.y,p.doorY])]);
function staticAccess(geom,pose){
 const a=streetBusAccess(pose);
 if(!a)return {status:'no-scheduled-door'};
 const {side,thresholdX,thresholdY,curbX,curbY}=a;
 const len=Math.hypot(thresholdX-curbX,thresholdY-curbY),n=Math.max(1,Math.ceil(len/2));
 let clear=true;
 for(let i=0;i<=n;i++)if(blocker('street',curbX+(thresholdX-curbX)*i/n,curbY+(thresholdY-curbY)*i/n,geom.world,true)){
  clear=false;break
 }
 return {status:side!==1?'wrong-vehicle-side':!clear?'static-path-blocked':'surveyed-right-side',
  side,thresholdX,thresholdY,curbX,curbY};
}
export function inspectSilverBusPublishedGeometry(){
 const g=geometry();
 if(!g)return null;
 const {legMs}=silverBusSchedule;
 return {topology:'silver-bus-published-v1',geometryKey:geometryKey(g),curbs:g.points.map(p=>({stop:p.name,x:p.x,y:p.doorY})),
  legs:[0,legMs].map(t=>{
   const v=silverBusAt(t,g.points);
   return {from:v.atStop,to:v.nextStop,...staticAccess(g,v)};
  })};
}

export async function readSilverBusPublishedRun(env){
 if(!env?.XILE_DB)return fail('unavailable');
 try {
  const db=env.XILE_DB,clock=await readClock(env);
  if(!motionOK(clock))return fail('dual-clock-required');
  const epoch=await readWorld63Epoch(db),start=await readState(db);
  if(!epoch||!validInt(start.version)||!start.version||!validInt(start.state?.now)||!validWorld63(start.state))
   return fail('world-required');
  if(clock.worldMs<Math.max(start.state.now,epoch.world_ms))return fail('clock-behind-world');
  const map=geometry();
  if(!map)return fail('nominal-geometry-unavailable');
  const final=await readClock(env),epochAgain=await readWorld63Epoch(db);
  const latest=await db.prepare("SELECT version,json_extract(body,'$.now') AS now FROM society_world WHERE singleton=1").first();
  if(!motionOK(final)||final.revision!==clock.revision||final.motionMs<clock.motionMs||final.worldMs<clock.worldMs||
     !same(epoch,epochAgain)||latest?.version!==start.version||latest?.now!==start.state.now)
   return fail('context-changed');
  const {route,cycleMs,legMs,dwellMs}=silverBusSchedule;
  const pose=silverBusAt(final.motionMs,map.points,route);
  if(!pose)return fail('nominal-timetable-unavailable');
  const opposite=pose.d===-1,from=silverBusStops[opposite?1:0],to=pose.nextStop;
  const at=pose.cycle*cycleMs+(opposite?legMs:0);
  return {ok:true,source:'published-schedule-only',liveVehicleVerified:false,occupancyVerified:false,
   topology:'silver-bus-published-v1',geometryKey:geometryKey(map),route,cycle:pose.cycle,from,to,epoch:[epoch.request_id,epoch.world_ms],
   run:[epoch.request_id,epoch.world_ms,route,pose.cycle,from],clockRevision:final.revision,observedMotion:final.motionMs,
   dwellStartMotion:at,departMotion:at+dwellMs,arrivalMotion:pose.arrivalPhase,scheduledDwell:pose.stopped,
   nominalPose:{x:pose.x,y:pose.y,angle:pose.angle},
   ...(pose.stopped?{surveyedAccess:staticAccess(map,pose)}:{})};
 }catch{return fail('unavailable')}
}
