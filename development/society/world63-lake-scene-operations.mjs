// The game-world owner supplies the existing private local-scene reader and
// an authenticated live head. No client position, HTTP entry or environment
// mutation is involved. Only the ground plane matters for this lake.
import {isolatedLakeDurableBridge,isolatedLakeDurableBridgePolicy} from './world63-lake-durable-bridge.mjs';
export const isolatedLakeScenePolicy=Object.freeze({mode:'isolated-lake-scene-hook-v1'});
const stop=()=>Object.freeze({ok:false,reason:'isolated-scene-not-enabled',maySettle:false});
const inert=Object.freeze({restore:async()=>stop(),resync:async()=>stop(),step:async()=>stop(),readCommittedFoot:()=>null});
const headKeys=['uid','cid','sessionBinding','generation','worldEpoch','epochWorldMs','topologyVersion','version','processedWorldMs','blockerRevision'];
const clockKeys=['protocol','paused','rate','revision','worldMs','motionMs'];
const sceneKeys=['uid','cid','generation','worldEpoch','topologyVersion','version','controlRevision','frameRevision','blockerRevision'];
const same=(a,b,k)=>k.every(n=>a?.[n]===b?.[n]);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const layers=new Set(['surface','underpass','elevated']);
const inside=(a,b)=>a?.left<=b.left&&a?.right>=b.right&&a?.top<=b.top&&a?.bottom>=b.bottom;
const ext=r=>({left:Math.floor(r.left),right:Math.ceil(r.right),top:Math.floor(r.top),bottom:Math.ceil(r.bottom)});
function surfaceBox(o){
 if(![o?.x,o?.y,o?.heading,o?.halfWidth,o?.halfLength].every(Number.isFinite)||
   o.halfWidth<=0||o.halfLength<=0||o.halfWidth>256||o.halfLength>256)return null;
 const c=Math.abs(Math.cos(o.heading)),s=Math.abs(Math.sin(o.heading)),
  x=c*o.halfLength+s*o.halfWidth,y=s*o.halfLength+c*o.halfWidth;
 return {left:o.x-x,right:o.x+x,top:o.y-y,bottom:o.y+y};
}
export function isolatedLakeSceneOperations({policy,enabled=false,env,owner,readHead,localScene,authorizeResync,now=()=>performance.now(),...sources}={}){
 if(policy!==isolatedLakeScenePolicy||enabled!==true||env?.SOCIETY!=='sandbox'||
    env.WORLD63_DUAL_PHASE!=='isolated-v1'||env.WORLD63_LAKE_DURABLE!=='isolated-v1')return inert;
 if(!owner||typeof owner!=='object'||typeof readHead!=='function'||typeof localScene?.read!=='function')
  return inert;
 const captureBlockers=isolatedLakeSceneCoverage({owner,readHead,localScene});
 const bridge=isolatedLakeDurableBridge({...sources,policy:isolatedLakeDurableBridgePolicy,env,owner,readHead,captureBlockers});
 const denied=reason=>Object.freeze({ok:false,reason,maySettle:false});
 const life=['uid','cid','sessionBinding','generation','worldEpoch','epochWorldMs','topologyVersion','authorityId','entityId','version'];
 const retryable=new Set(['current-authority-not-ready','cold-foot-not-covered','cold-authority-changed']);
 const known=h=>['uid','cid','sessionBinding','worldEpoch','topologyVersion','authorityId','entityId']
  .every(k=>typeof h?.[k]==='string'&&h[k].length>0)&&nat(h.generation)&&h.generation>0&&
  nat(h.epochWorldMs)&&nat(h.version)&&h.version>0;
 const maxMs=15000;
 let attempted=false,pending=null;
 async function restore(caller){
  if(caller!==owner||attempted)return denied('explicit-resync-required');
  attempted=true;
  let started,prior;
  if(typeof authorizeResync==='function'){
   try{
    started=now();
    const head=await readHead();
    if(known(head)&&Number.isFinite(started))prior=Object.freeze(Object.fromEntries(life.map(k=>[k,head[k]])));
   }catch{}
  }
  const out=await bridge.restore(owner);
  if(prior&&retryable.has(out.reason))pending={prior,started};
  return out;
 }
 async function resync(caller){
  if(caller!==owner||!pending)return denied('no-current-resync-request');
  const retry=pending;pending=null; // consume once, including failed/timed-out attempts
  const fresh=()=>{const age=now()-retry.started;return Number.isFinite(age)&&age>=0&&age<=maxMs};
  try{
   if(!fresh())return denied('resync-expired');
   const head=await readHead();
   if(!known(head)||!same(head,retry.prior,life)||!fresh()||
      await authorizeResync(owner,retry.prior)!==true)return denied('resync-identity-not-authorized');
   const current=await readHead();
   if(!known(current)||!same(current,retry.prior,life)||!fresh())return denied('resync-identity-not-authorized');
   return await bridge.restore(owner,retry.prior);
  }catch{return denied('resync-identity-not-authorized')}
 }
 return Object.freeze({restore,resync,step:bridge.step,readCommittedFoot:bridge.readCommittedFoot});
}

// Private original Fleet scene gate, shared by movement and read-only observations.
export function isolatedLakeSceneCoverage({owner,readHead,localScene}={}){
 if(!owner||typeof owner!=='object'||typeof readHead!=='function'||typeof localScene?.read!=='function')return async()=>null;
 async function captureBlockers(pin,extent,oldFoot){
  try{
   if(!Number.isFinite(oldFoot?.x)||!Number.isFinite(oldFoot?.y))return null;
   const head=await readHead();
   if(!same(head,pin,headKeys)||!same(head.clock,pin.clock,clockKeys)||
      !nat(head.controlRevision)||!nat(head.frameRevision))return null;
   const wanted=Object.freeze(ext(extent));
   if(!Object.values(wanted).every(nat))return null;
   const scene=await localScene.read(owner,pin.clock,wanted);
   if(scene?.source!=='isolated-world63-local-physics-v1'||scene.complete!==true||!inside(scene.coverage,wanted)||
      !same(scene,head,sceneKeys)||scene.clockRevision!==pin.clock.revision||
      scene.motionMs!==pin.clock.motionMs||scene.worldMs!==pin.clock.worldMs||
      scene.foot?.level!=='surface'||scene.foot?.mode!=='foot'||scene.foot.x!==oldFoot.x||scene.foot.y!==oldFoot.y||
      scene.foot.frameRevision!==scene.frameRevision||scene.foot.motionMs!==scene.motionMs||
      !Array.isArray(scene.vehicles)||!Array.isArray(scene.obstacles)||scene.obstacles.length>128||
      scene.vehicles.some(x=>!layers.has(x?.level)||x.level==='surface')||
      scene.obstacles.some(x=>!layers.has(x?.level)))return null;
   const boxes=scene.obstacles.filter(x=>x.level==='surface').map(surfaceBox);
   if(boxes.some(x=>!x))return null;
   const current=await readHead();
   if(!same(current,head,[...headKeys,...sceneKeys])||!same(current.clock,head.clock,clockKeys))return null;
   return {...pin,owner,committed:true,coverage:scene.coverage,boxes,
    sceneFrameRevision:scene.frameRevision,sceneControlRevision:scene.controlRevision};
  }catch{return null}
 }
 return captureBlockers;
}
