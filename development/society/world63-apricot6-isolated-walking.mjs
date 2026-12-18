// Isolated server-side land-walking controller. This does not bind to the
// public Worker, presence, any player row, or the official movement clock.
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
import {footGait} from '../../site/city2d-journey-guide.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianVehicleBlocked,stationaryRoadOverlap} from '../../site/city2d-traffic.js';

const dirs=Object.freeze({east:[1,0],west:[-1,0],north:[0,-1],south:[0,1]});
const maxStepMs=250,maxStaticStep=1;
const key=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=128;
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const denied=code=>({ok:false,code});
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const validScope=a=>key(a?.uid)&&key(a.cid)&&nat(a.generation)&&a.generation>0&&key(a.worldEpoch)&&key(a.topologyVersion);
const same=(a,b)=>validScope(a)&&validScope(b)&&['uid','cid','generation','worldEpoch','topologyVersion'].every(k=>a[k]===b[k]);
const formalDirection=d=>typeof d==='string'&&Object.hasOwn(dirs,d);
function intent(c){
 if(!c||typeof c!=='object'||Array.isArray(c))return null;
 if(c.op==='stop'&&Object.keys(c).length===1&&Object.hasOwn(c,'op'))return {direction:null};
 if(c.op==='start'&&Object.keys(c).length===2&&Object.hasOwn(c,'op')&&Object.hasOwn(c,'direction')&&formalDirection(c.direction))
  return {direction:c.direction};
 return null;
}
const validBody=b=>point(b)&&[b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&b.halfLength>0&&b.halfWidth>0&&
 ['surface','underpass'].includes(b.level)&&Math.abs(b.c*b.c+b.s*b.s-1)<1e-6;
const bodyAt=(x,y)=>({x,y,c:1,s:0,halfLength:7,halfWidth:7});
const finitePace=n=>nat(n)&&n>0&&n<=160;

// Authority adapters are internal. readControl supplies an already-authorized
// start, never a client x/y. snapshot tracks even a stationary blocker update.
// commitMotion(expected,next) MUST atomically compare the same scope, current
// foot ownership and control/frame/blocker/clock revisions BEFORE storing next.
export function makeApricot6IsolatedWalking({owner,world,readClock,readControl,readMotion,readBlockerFrame,commitMotion}={}){
 const configured=owner!==null&&typeof owner==='object'&&typeof world?.at==='function'&&
  [readClock,readControl,readMotion,readBlockerFrame,commitMotion].every(f=>typeof f==='function');
 const trusted=(v,a)=>v?.owner===owner&&same(v,a);
 const walkable=(x,y)=>!blocker('street',x,y,world,true);

 async function cycle(actor,nextIntent){
  if(!configured)return denied('walking-source-unwired');
  if(!validScope(actor)||actor.restricted!==false)return denied('walking-actor-invalid');
  let clock;
  try{clock=admittedWorldClock(await readClock(),{dual:true})}catch{return denied('walking-clock-invalid')}
  if(clock.protocol!==dualPhaseV1||clock.paused)return denied('walking-clock-invalid');
  const control=await readControl(actor);
  if(!trusted(control,actor)||(control.mode!=='street-foot'||control.level!=='surface')||!nat(control.controlRevision)||
     !nat(control.frameRevision)||control.frameRevision>=Number.MAX_SAFE_INTEGER||!nat(control.blockerRevision)||
     control.clockRevision!==clock.revision||!finitePace(control.walk))
   return denied('walking-control-unavailable');
  const last=await readMotion(actor);
  const prior=last??control.authorizedStart;
  if(!trusted(prior,actor)||!point(prior)||prior.controlRevision!==control.controlRevision||
     prior.frameRevision!==control.frameRevision||prior.clockRevision!==clock.revision||
     !nat(prior.motionMs)||!nat(prior.worldMs)||prior.motionMs>clock.motionMs||prior.worldMs>clock.worldMs||
     !(prior.direction===null||formalDirection(prior.direction))||!last&&prior.direction!==null)
   return denied('walking-anchor-or-revision-invalid');
  const dt=clock.motionMs-prior.motionMs;
  if(dt>maxStepMs)return denied('walking-frame-expired');
  const expected={uid:actor.uid,cid:actor.cid,generation:actor.generation,worldEpoch:actor.worldEpoch,
   topologyVersion:actor.topologyVersion,owner,mode:'street-foot',level:'surface',
   controlRevision:control.controlRevision,frameRevision:control.frameRevision,
   blockerRevision:control.blockerRevision,clockRevision:clock.revision,
   motionMs:clock.motionMs,worldMs:clock.worldMs};
  const frame=await readBlockerFrame(Object.freeze({...expected}));
  if(!frame||Object.entries(expected).some(([k,v])=>frame[k]!==v)||
     !Array.isArray(frame.bodies)||frame.bodies.length>256||!frame.bodies.every(validBody))
   return denied('walking-blocker-frame-unavailable');
  const bodies=frame.bodies.filter(b=>b.level==='surface');
  const stand=(x,y)=>walkable(x,y)&&!bodies.some(b=>stationaryRoadOverlap(bodyAt(x,y),b));
  if(!walkable(prior.x,prior.y))return denied('walking-anchor-or-revision-invalid');

  const [dx,dy]=prior.direction===null?[0,0]:dirs[prior.direction];
  const distance=prior.direction===null?0:footGait({stride:{walk:control.walk}}).walking*dt/1000;
  let x=prior.x+dx*distance,y=prior.y+dy*distance,blocked=!stand(prior.x,prior.y);
  const steps=Math.ceil(distance/maxStaticStep);
  for(let i=1;!blocked&&i<=steps;i++){
   const d=distance*i/steps;
   if(!walkable(prior.x+dx*d,prior.y+dy*d))blocked=true;
  }
  if(!blocked&&(!stand(Math.round(x),Math.round(y))||
     pedestrianVehicleBlocked(bodies,prior.x,prior.y,x,y)))blocked=true;
  if(blocked){x=prior.x;y=prior.y}
  const committedWalkable=stand(Math.round(x),Math.round(y));
  const state={...expected,source:'authoritative-world63-motion',room:'street',
   locomotion:committedWalkable?'foot':'blocked',frameRevision:control.frameRevision+1,x,y,
   direction:blocked?null:(nextIntent?nextIntent.direction:prior.direction)};
  if(await commitMotion(expected,Object.freeze(state))!==true)return denied('walking-commit-stale');
  return blocked?denied('walking-step-blocked'):{ok:true,state:'committed',frameRevision:state.frameRevision};
 }
 return Object.freeze({
  async command(actor,command){
   const parsed=intent(command);if(!parsed)return denied('walking-command-invalid');
   return cycle(actor,parsed);
  },
  async tick(actor){return cycle(actor,null)},
  // Internal cursor input only. None for wrong actor/topology/control revision.
  // A committed blocked state is a tombstone, not a valid foot proof.
  async readLatestCommittedFootFrame(actor){
   if(!configured||!validScope(actor)||actor.restricted!==false)return null;
   const control=await readControl(actor),prior=await readMotion(actor);
   if(!trusted(control,actor)||!trusted(prior,actor)||(control.mode!=='street-foot'||control.level!=='surface')||!point(prior)||
     prior.frameRevision!==control.frameRevision||prior.controlRevision!==control.controlRevision||
     prior.clockRevision!==control.clockRevision||prior.blockerRevision!==control.blockerRevision)return null;
   const {uid,cid,generation,worldEpoch,topologyVersion,frameRevision,motionMs,worldMs,clockRevision,source,room,locomotion}=prior;
   return {uid,cid,generation,worldEpoch,topologyVersion,frameRevision,motionMs,worldMs,clockRevision,source,room,locomotion,
    ...(locomotion==='foot'?{x:Math.round(prior.x),y:Math.round(prior.y)}:{})};
  }
 });
}
