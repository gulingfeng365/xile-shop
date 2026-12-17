// Isolated background walking pilot. No browser endpoint, timer, bindings,
// account writes, equipped speed or migration. All adapters below are private.
import {dualPhaseV1} from './world-clock-contract.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianVehicleBlocked} from '../../site/city2d-traffic.js';

export const walkPilotSpeed=36;
const maxWindowMs=80,maxLeg=480;
const natural=v=>Number.isSafeInteger(v)&&v>=0;
const id=v=>typeof v==='string'&&v.length>0&&v.length<=128&&!/\s/.test(v);
const pos=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const samePosition=(a,b)=>distance(a,b)<=1e-8;
const sameScope=(a,b)=>b&&a.uid===b.uid&&a.cid===b.cid&&a.generation===b.generation&&a.epoch===b.epoch&&a.map===b.map;
const validScope=a=>a?.eligible===true&&id(a.uid)&&id(a.cid)&&id(a.epoch)&&id(a.map)&&natural(a.generation)&&a.generation>=1;
const goodClock=c=>c?.protocol===dualPhaseV1&&natural(c.revision)&&natural(c.worldMs)&&natural(c.motionMs)&&
 ((c.paused===true&&c.rate===0)||(c.paused===false&&c.rate===1.5));
const status=r=>r?{journey:r.id,status:r.status,position:[...r.position]}:null;
const validBody=b=>b&&[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&
 Math.abs(Math.hypot(b.c,b.s)-1)<1e-6&&b.halfLength>0&&b.halfWidth>0;

// Keeping these inputs private is part of the safety contract:
// - sessionScope enforces the real login, enabled character, immovable case/
//   trip gates, world initialization epoch, and immutable geometry revision.
// - resolveIntent resolves a durable, explicitly confirmed server intent
//   with an independently known standing position. It never reads presence
//   or a client coordinate as a starting point. Request only passes an ID.
// - occupancy returns complete, conservatively swept footprints for the
//   entire interval, including people and vehicles entering the sweep;
//   sampled render positions alone are not sufficient.
// - store.cas checks both the old record and the current identity/map scope
//   atomically. The private worker scheduler, not resume/read, runs advance.
export function createBackgroundWalkPilot({world,store,sessionScope,actorScope,clock,resolveIntent,occupancy}){
 const trusted=async(read,arg)=>{
  const scope=await read(arg);
  if(!validScope(scope))return null;
  const {uid,cid,generation,epoch,map}=scope;
  return {uid,cid,generation,epoch,map};
 };
 const snapshot=async()=>{
  const sample=await clock();
  return goodClock(sample)?sample:null;
 };
 const staticClear=(a,b)=>{
  const n=Math.max(1,Math.ceil(distance(a,b)/2));
  for(let i=0;i<=n;i++){
   const u=a[0]+(b[0]-a[0])*i/n,v=a[1]+(b[1]-a[1])*i/n;
   if(blocker('street',u,v,world,true))return false;
  }
  return true;
 };
 async function start(session,confirmation){
  if(!id(confirmation))return null;
  const scope=await trusted(sessionScope,session);
  if(!scope)return null;
  const sample=await snapshot();
  if(!sample||sample.paused)return null;
  const prior=await store.read(scope.uid);
  if(prior&&!sameScope(scope,prior.scope))return null;
  if(prior?.id===confirmation)return status(prior);
  if(prior&&!['cancelled','arrived'].includes(prior.status))return null;
  const intent=await resolveIntent(scope,confirmation);
  if(!intent||intent.confirmed!==true||intent.id!==confirmation||!sameScope(scope,intent.scope)||
     !pos(intent.from)||!pos(intent.to)||distance(intent.from,intent.to)>maxLeg||
     samePosition(intent.from,intent.to)||!staticClear(intent.from,intent.to))return null;
  // Durable intent generations must go forward. Old confirmations must not
  // become start requests after the most recent job has ended.
  if(!natural(intent.order)||prior&&intent.order<=prior.order)return null;
  const next={id:confirmation,order:intent.order,scope,status:'walking',
   position:[...intent.from],to:[...intent.to],worldMs:sample.worldMs,motionMs:sample.motionMs,revision:sample.revision};
  return await store.cas(scope.uid,prior,next,scope)?status(next):null;
 }
 async function read(session){
  const scope=await trusted(sessionScope,session);
  if(!scope)return null;
  const row=await store.read(scope.uid);
  return sameScope(scope,row?.scope)?status(row):null;
 }
 async function cancel(session,journey){
  const scope=await trusted(sessionScope,session);
  if(!scope)return null;
  const prior=await store.read(scope.uid);
  if(!sameScope(scope,prior?.scope)||prior.id!==journey)return null;
  if(['arrived','cancelled'].includes(prior.status))return status(prior);
  const next={...prior,status:'cancelled'};
  return await store.cas(scope.uid,prior,next,scope)?status(next):null;
 }
 async function advance(uid){
  const scope=await trusted(actorScope,uid);
  if(!scope||scope.uid!==uid)return null;
  const prior=await store.read(uid);
  if(!sameScope(scope,prior?.scope))return null;
  if(['arrived','cancelled'].includes(prior.status))return status(prior);
  const sample=await snapshot();
  if(!sample||sample.worldMs<prior.worldMs||sample.motionMs<prior.motionMs||sample.revision<prior.revision)
   return {journey:prior.id,status:'waiting',position:[...prior.position]};
  const delta=sample.motionMs-prior.motionMs;
  // No delayed catch-up. If execution or data was absent, skip the interval,
  // then let genuinely complete future frames move from the same point.
  const next={...prior,status:'waiting',revision:sample.revision,worldMs:sample.worldMs,motionMs:sample.motionMs};
  if(!sample.paused&&sample.revision===prior.revision&&delta>0&&delta<=maxWindowMs){
   const left=distance(prior.position,prior.to);
   const step=Math.min(left,delta*walkPilotSpeed/1000);
   const q=step===left?[...prior.to]:prior.position.map((p,i)=>p+(prior.to[i]-p)*step/left);
   const frame=await occupancy({scope,journey:prior.id,from:prior.motionMs,to:sample.motionMs,
    revision:sample.revision,start:[...prior.position],end:[...q]});
   if(frame?.complete===true&&frame.map===scope.map&&frame.epoch===scope.epoch&&
      frame.from===prior.motionMs&&frame.to===sample.motionMs&&frame.revision===sample.revision&&
      Array.isArray(frame.bodies)&&frame.bodies.length<=256&&frame.bodies.every(validBody)){
    if(staticClear(prior.position,q)&&!pedestrianVehicleBlocked(frame.bodies,...prior.position,...q)){
     next.position=q;
     next.status=step===left?'arrived':'walking';
    }else next.status='blocked';
   }
  }else if(!sample.paused&&sample.revision===prior.revision&&delta===0)return status(prior);
  return await store.cas(uid,prior,next,scope)?status(next):null;
 }
 return Object.freeze({start,read,cancel,advance});
}
