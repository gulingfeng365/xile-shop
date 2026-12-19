// Detached supervision-only street cleanup. No Worker import, IPC/session
// route, workplace roster, employment record, inventory or payroll use.
import {address} from '../site/city2d-jobs.js';
import {width,originY} from '../site/city2d-region.js';
import {rentalDoorAccess} from '../site/city2d-destination-search.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {createIsolatedCleanupOrder} from './isolated-cleanup-order.mjs';

const targetId='street-clean:district-0-9:front-v1';
const fail=code=>({ok:false,code});
export function openIsolatedPublicStreetCleanup(env,{world,supervisedActor,managed}={}){
 if(env?.TRIAL_PUBLIC_STREET_CLEANUP!=='managed-memory-v1')return null;
 if(env.SOCIETY!=='sandbox'||env.TRIAL_DB!==':memory:'||env.TRIAL_MANAGED!=='1'||
    managed!==true||!supervisedActor||typeof supervisedActor!=='object')
  throw Error('Expected a supervised memory-only cleanup fixture');
 const q=address(0,9),tile=world.at(q.i*width,originY(q.j)),p=tile?.stops?.[q.id],lot=world.venues.get(q.id);
 if(q.id!=='district-0-9'||!p||lot?.plotId!==q.id||lot.city!==0||lot.sector!==9||lot.site||lot.use!=='office')return null;
 const safe=(x,y)=>!blocker('street',x,y,world,true);
 const streetPlace=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
 const spot=rentalDoorAccess(tile,q.id,safe,streetPlace);
 if(!spot||Math.hypot(spot.point[0]-p[0],spot.point[1]-p[1])>=13)return null;
 const [x,y]=spot.point,target=Object.freeze({id:targetId,room:'street',x,y});
 const atTarget=s=>s?.room==='street'&&s.vehicle===0&&Number.isFinite(s.x)&&Number.isFinite(s.y)&&
  Math.hypot(s.x-x,s.y-y)<=18&&world.at(s.x,s.y)===tile&&safe(s.x,s.y)&&streetPlace(s.x,s.y)===null;
 // The capability only proves fixture supervision, never a game job.
 const proof=Object.freeze({}),fixture=createIsolatedCleanupOrder({target,atTarget,eligible:x=>x===proof,
  claimedText:'已领取街面清扫任务（隔离）。',
  completeText:'已清理原营造社门前污渍（隔离）。未产生工资或物品。'});
 let handle=null,last;
 const authenticated=actor=>actor===supervisedActor;
 const owns=s=>s&&Number.isSafeInteger(s.worldMs)&&s.worldMs>=0&&typeof s.paused==='boolean';
 function sample(actor,s,{interrupted=false}={}){
  if(!authenticated(actor))return fail('not-authorized');
  if(!handle)return fail('no-isolated-shift');
  if(!owns(s)||s.worldMs<last.worldMs)return fail('sample-rejected');
  if(interrupted)fixture.breakContinuousObservation(handle);
  // A pause can hold the exact same clock instant and must still prevent completion.
  if(s.paused&&s.worldMs===last.worldMs){last={...s};return {ok:true}}
  // The first post-pause sample must not accrue the interval it bridges.
  const result=fixture.sampleByController(handle,last.paused&&!s.paused?{...s,paused:true}:s);
  if(result.ok)last={...s};
  return result;
 }
 return Object.freeze({
  start(actor,s){
   if(!authenticated(actor))return fail('not-authorized');
   if(handle)return fail('shift-already-started');
   if(!owns(s)||s.paused||!atTarget(s))return fail('not-at-legal-public-footpoint');
   handle=fixture.issueTestRole(proof);
   const result=fixture.sampleByController(handle,s);
   if(result.ok)last={...s};return result
  },
  sample,
  step(actor,id,op){
   if(!authenticated(actor))return fail('not-authorized');
   if(!handle)return fail('no-isolated-shift');
   if(last?.paused)return fail('world-paused');
   if(!atTarget(last))return fail('not-at-legal-public-footpoint');
   return fixture.dispatch(handle,id,op)
  },
  state(s){
   const projected=atTarget(s)?fixture.project('street'):null;
   return projected?{...projected,shift:handle?'started':'not-started'}:null
  }
 });
}
