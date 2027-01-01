// Local pending-path capture for a registered ordinary driver.
// Source-only integration stage. This module never sends HTTP, moves a
// character, changes controls, opens a modal, issues a receipt or grants
// parking, and is not mounted by the R1244 host. All observations remain
// private/untrusted until the original server owner verifies and commits.
const VERSION=1;
const PREFIX='xile.world63.registered-path.pending.v1.';
const MAX_FRAMES=8192,MAX_MS=320000,MAX_STEPS=64,MIN_STEP=100,MAX_STEP=5000;
const SAVE_INTERVAL_MS=1000;
const HEX=/^[a-f0-9]{64}$/;
const ID=/^[a-zA-Z0-9_-]{1,128}$/;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const keys=(v,list)=>v&&typeof v==='object'&&!Array.isArray(v)&&
 Object.keys(v).length===list.length&&list.every(k=>Object.hasOwn(v,k));
const pose=p=>keys(p,['x','y','angle'])&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&
 Number.isFinite(p.angle)&&Math.abs(p.angle)<=2*Math.PI;
// Server head/receipt uses its exact normalized angle. Only actual local
// sampled endpoints must have the original client's two-decimal form.
const samplePose=p=>pose(p)&&Math.abs(p.angle*100-Math.round(p.angle*100))<1e-7;
const copyPose=p=>Object.freeze({x:p.x,y:p.y,angle:p.angle});
const samePose=(a,b)=>pose(a)&&pose(b)&&a.x===b.x&&a.y===b.y&&
 Math.abs(Math.atan2(Math.sin(a.angle-b.angle),Math.cos(a.angle-b.angle)))<=1e-9;
const canonical=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.angle)?
 {x:Math.round(p.x),y:Math.round(p.y),angle:Math.round((p.angle%(2*Math.PI))*100)/100}:null;
const fields=['scope','cid','generation','titleKey','motionKey','revision','epochId','epochWorldMs','geometryPin'];
function binding(h){
 if(!h||!HEX.test(h.scope??'')||typeof h.cid!=='string'||!h.cid||
   !nat(h.generation)||h.generation<1||!nat(h.revision)||h.revision<1||
   typeof h.epochId!=='string'||!h.epochId||!nat(h.epochWorldMs)||!HEX.test(h.geometryPin??''))return null;
 try{
  const t=JSON.parse(h.titleKey),m=JSON.parse(h.motionKey);
  if(!Array.isArray(t)||t.length!==5||!Array.isArray(m)||m.length!==8||
    m[0]!==h.cid||m[1]!==h.generation||m[7]!==h.revision||
    m[6]!==t[0]||m[5]!==t[1]||m[4]!==t[2]||m[3]!==t[3])return null;
 }catch{return null}
 return Object.freeze(Object.fromEntries(fields.map(k=>[k,h[k]])));
}
const sameBinding=(a,b)=>!!a&&!!b&&fields.every(k=>a[k]===b[k]);
// The owning host must supply this from a successfully verified ORIGINAL
// server read/receipt. A locally constructed ref, HTTP 200 or position
// echo is not authority. anchorRef is not saved to browser storage.
function ownerHead(h){
 const claim=binding(h);
 return claim&&HEX.test(h.anchorRef??'')&&HEX.test(h.priorRowHash??'')&&nat(h.seen)&&pose(h.pose)?
 Object.freeze({...claim,anchorRef:h.anchorRef,priorRowHash:h.priorRowHash,seen:h.seen,pose:copyPose(h.pose)}):null;
}
const sameHead=(a,b)=>sameBinding(a,b)&&a.priorRowHash===b.priorRowHash&&a.seen===b.seen&&samePose(a.pose,b.pose);
const sample=(f,sequence,elapsed)=>Object.freeze({seq:sequence,durationMs:f.at-elapsed,pose:copyPose(f.pose)});
const frozenSamples=v=>Object.freeze(v.map(s=>Object.freeze({seq:s.seq,durationMs:s.durationMs,pose:copyPose(s.pose)})));
const payload=(head,pending)=>Object.freeze({anchorRef:head.anchorRef,requestId:pending.requestId,samples:pending.samples});
async function digest(v){
 // This only identifies exact request bytes for idempotency confirmation;
 // it is not a signature. The owner verifies the server-signed receipt.
 if(!globalThis.crypto?.subtle||typeof TextEncoder!=='function')return null;
 const raw=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)));
 return [...new Uint8Array(raw)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function restored(raw,head){
 if(!raw||raw.version!==VERSION||raw.priorRowHash!==head.priorRowHash||raw.seen!==head.seen||
   !sameBinding(raw.binding,head)||!samePose(raw.base,head.pose)||!samplePose(raw.held)||
   !nat(raw.elapsed)||raw.elapsed>MAX_MS||!nat(raw.serial)||!Array.isArray(raw.frames)||raw.frames.length>MAX_FRAMES||
   ![null,'continuity','capacity','clock','mount-transition'].includes(raw.breakReason))return null;
 let seq=0,at=0;
 const frames=[];
 for(const f of raw.frames){
  if(!keys(f,['serial','at','pose'])||!nat(f.serial)||f.serial<=seq||seq!==0&&f.serial!==seq+1||!nat(f.at)||f.at<=at||f.at>raw.elapsed||!samplePose(f.pose))return null;
  frames.push(Object.freeze({serial:f.serial,at:f.at,pose:copyPose(f.pose)}));seq=f.serial;at=f.at;
 }
 if(raw.frames.length&&raw.serial!==seq||raw.elapsed!==(frames.at(-1)?.at??0)||!raw.breakReason&&!samePose(raw.held,frames.at(-1)?.pose??head.pose))return null;
 let pending=null;
 if(raw.pending){
  const p=raw.pending;
  if(!keys(p,['requestId','payloadHash','throughSerial','samples'])||!ID.test(p.requestId??'')||!HEX.test(p.payloadHash??'')||!nat(p.throughSerial)||
    !Array.isArray(p.samples)||!p.samples.length||p.samples.length>MAX_STEPS)return null;
  let prev=0,index=0;
  for(const s of p.samples){
   if(!keys(s,['seq','durationMs','pose'])||s.seq!==index+1||!nat(s.durationMs)||
     s.durationMs<MIN_STEP||s.durationMs>MAX_STEP||!samplePose(s.pose))return null;
   prev+=s.durationMs;
   const f=frames.find(v=>v.at===prev);
   if(!f||!samePose(f.pose,s.pose)||index===p.samples.length-1&&f.serial!==p.throughSerial)return null;
   index++;
  }
  pending=Object.freeze({requestId:p.requestId,payloadHash:p.payloadHash,throughSerial:p.throughSerial,
   samples:frozenSamples(p.samples)});
 }
 return {head,frames,serial:raw.serial,elapsed:raw.elapsed,held:copyPose(raw.held),breakReason:raw.breakReason,pending};
}
// storage may be the tab's own sessionStorage only. No fetch, timers,
// account-wide history, credentials, or automatic restoration of the map.
// verifyHead and verifyReceipt are mandatory ORIGINAL owner proof checks;
// neither may be implemented as response.ok or a client flag.
export function createRegisteredPathJournal({now=()=>performance.now(),storage=null,verifyHead,verifyReceipt}={}){
 let state=null,lastAt=null,lastSaveAt=-Infinity,preparing=false,confirming=false,persistedSerial=null,storageBlocked=false,sessionEpoch=0,opening=false,needsLocalResume=false;
 function save(force=false){
  if(!state||!storage||storageBlocked)return false;
  const t=now();if(!force&&Number.isFinite(t)&&t-lastSaveAt<SAVE_INTERVAL_MS)return false;
  lastSaveAt=Number.isFinite(t)?t:lastSaveAt;
  const h=state.head;
  try{
   // Strip the opaque anchorRef. The local record is tied to the original
   // signed head fingerprint, not a reusable capability or a server receipt.
   storage.setItem(PREFIX+h.priorRowHash,JSON.stringify({version:VERSION,priorRowHash:h.priorRowHash,seen:h.seen,
    binding:binding(h),base:h.pose,frames:state.frames,elapsed:state.elapsed,serial:state.serial,
    held:state.held,breakReason:state.breakReason,pending:state.pending}));
   persistedSerial=state.serial;return true;
  }catch{return false}
 }
 async function verifiedHead(rawHead,epoch,purpose='current-head'){
  if(typeof verifyHead!=='function')return null;
  try{
   const raw=JSON.parse(JSON.stringify(rawHead)),h=ownerHead(raw);
   return h&&await verifyHead(raw,h,purpose)===true&&sessionEpoch===epoch?h:null;
  }catch{return null}
 }
 async function inspectLocalCheckpoint(rawHead){
  const epoch=sessionEpoch,h=await verifiedHead(rawHead,epoch);if(!h||epoch!==sessionEpoch||!storage)return null;
  try{
   const raw=storage.getItem(PREFIX+h.priorRowHash),v=raw?restored(JSON.parse(raw),h):null;
   return v?Object.freeze({held:copyPose(v.held),hasPending:!!v.pending,unverifiedLocalOnly:true}):null;
  }catch{return null}
 }
 // Read actual local body and current mount binding AFTER asynchronous
 // verified head read; never arm a path from an older clicked position.
 async function openVerifiedHead(rawHead,readActualLocal){
  if(opening||typeof readActualLocal!=='function')return false;
  const epoch=sessionEpoch;
  opening=true;
  let h;try{h=await verifiedHead(rawHead,epoch)}finally{opening=false}
  let actual;try{actual=readActualLocal()}catch{return false}
  const local=canonical(actual?.pose);
  if(!h||epoch!==sessionEpoch||!sameBinding(h,binding(actual?.claim))||!pose(local)||state&&!sameHead(state.head,h))return false;
  if(state){
   if(state.head.anchorRef!==h.anchorRef||!samePose(state.held,local))return false;
   if(needsLocalResume){const t=now();lastAt=Number.isFinite(t)?Math.floor(t):null;needsLocalResume=false}
   return true;
  }
  let raw=null;
  try{raw=storage?.getItem(PREFIX+h.priorRowHash)}catch{
   // Storage can be blocked without invalidating the actual local role.
   // Keep memory-only capture if still at the verified head; don't replace
   // any unreadable prior checkpoint or claim durable persistence.
   if(!samePose(h.pose,local))return false;
   storageBlocked=true;
  }
  let recovered=null;
  if(raw!==null&&raw!==undefined){
   try{recovered=restored(JSON.parse(raw),h)}catch{}
   // Never replace an unreadable or unrelated local checkpoint with defaults.
   if(!recovered||!samePose(recovered.held,local))return false;
  }else if(!samePose(h.pose,local))return false;
  state=recovered??{head:h,frames:[],serial:0,elapsed:0,held:copyPose(local),breakReason:null,pending:null};
  // A reload's monotonic clock starts anew. No elapsed offline/reload time
  // or invented segment is attributed to a path.
  const t=now();lastAt=Number.isFinite(t)?Math.floor(t):null;
  save(true);return true;
 }
 function markBreak(claim,reason='mount-transition'){
  if(!state||!sameBinding(state.head,binding(claim)))return false;
  const first=!state.breakReason;
  state.breakReason??=['continuity','capacity','clock','mount-transition'].includes(reason)?reason:'continuity';
  lastAt=null;save(first);return false;
 }
 function failObserved(claim,local,reason){
  // Only a verified call-site's actual ordinary local frame updates this
  // private held mark even when it is no longer a replayable path.
  if(pose(local))state.held=copyPose(local);
  return markBreak(claim,reason);
 }
 // Host calls only after the original, collision-checked ordinary driver
 // integrator updates its real local body. No navigation targets, remote
 // NPC poses, water/ramp/parking-assist/highway or restored old points.
 // The source literal is a call-site contract, not evidence of trust.
 // Return values describe capture availability only, never permission to move.
 // No caller may branch ordinary local movement on a false capture result.
 function observeActualFrame(claim,actualPose,source){
  if(!state||needsLocalResume||!sameBinding(state.head,binding(claim)))return false;
  if(source!=='ordinary-driver-post-step')return markBreak(claim);
  const local=canonical(actualPose);
  if(!pose(local))return markBreak(claim,'continuity');
  if(state.breakReason){state.held=copyPose(local);save();return false}
  const t=now(),at=Number.isFinite(t)?Math.floor(t):null;
  if(at===null||lastAt===null||at<lastAt)return failObserved(claim,local,'clock');
  const duration=at-lastAt;
  // A distinct movement in the same rounded millisecond is not assigned a
  // fabricated duration; keep the actual view, but do not offer a replay.
  if(duration===0)return samePose(local,state.held)||failObserved(claim,local,'clock');
  if(duration>MAX_STEP)return failObserved(claim,local,'continuity');
  // Idle frames do not fill the path buffer at display refresh frequency.
  // Keep the last recorded time, so the next real observation includes
  // only elapsed time observed within this continuously running document.
  if(samePose(local,state.held)&&duration<SAVE_INTERVAL_MS)return true;
  if(state.frames.length>=MAX_FRAMES||state.elapsed+duration>MAX_MS)return failObserved(claim,local,'capacity');
  lastAt=at;state.elapsed+=duration;state.held=copyPose(local);
  // Retain actual frame endpoints, including observed stationary frames.
  // The preparation stage may select actual endpoints only, never synthesize
  // intermediate coordinates or claim the swept chord was already accepted.
  state.frames.push(Object.freeze({serial:++state.serial,at:state.elapsed,pose:state.held}));
  save();return true;
 }
 async function prepare(){
  const s=state;
  if(!s||needsLocalResume||s.breakReason||preparing||confirming)return null;
  preparing=true;
  try{
   if(s.pending){
    const request=payload(s.head,s.pending);
    return await digest(request)===s.pending.payloadHash&&state===s&&!s.breakReason?
     Object.freeze({request,payloadHash:s.pending.payloadHash,throughSerial:s.pending.throughSerial,readyForRelease:false}):null;
   }
   const samples=[];let elapsed=0,throughSerial=0,moved=false,prior=s.head.pose;
   for(const f of s.frames){
    const dt=f.at-elapsed;
    if(dt<MIN_STEP)continue;
    if(dt>MAX_STEP)return null;
    samples.push(sample(f,samples.length+1,elapsed));
    moved||=!samePose(prior,f.pose);prior=f.pose;elapsed=f.at;throughSerial=f.serial;
    if(samples.length===MAX_STEPS)break;
   }
   if(!moved||!samples.length||typeof globalThis.crypto?.randomUUID!=='function')return null;
   const draft=Object.freeze({requestId:globalThis.crypto.randomUUID(),throughSerial,samples:Object.freeze(samples)});
   if(!ID.test(draft.requestId))return null;
   const request=payload(s.head,draft),hash=await digest(request);
   if(state!==s||s.breakReason||s.pending||!hash)return null;
   s.pending=Object.freeze({...draft,payloadHash:hash});save(true);
   // No auto-POST or auto-retry. Caller may only send through the original
   // owner after that route and exact receipt authority have been reviewed.
   return Object.freeze({request,payloadHash:hash,throughSerial,readyForRelease:false});
  }catch{return null}
  finally{preparing=false}
 }
 function matchingReceipt(raw,s,next){
  const p=s?.pending,h=s?.head;
  if(!p||!h||!next)return null;
  let receipt;try{receipt=JSON.parse(JSON.stringify(raw))}catch{return null}
  const end=p.samples.at(-1).pose;
  if(!sameBinding(h,next)||next.priorRowHash===h.priorRowHash||next.seen<=h.seen||!samePose(next.pose,end)||
    !receipt||receipt.requestId!==p.requestId||receipt.payloadHash!==p.payloadHash||
    receipt.previousPriorRowHash!==h.priorRowHash||receipt.previousAnchorRef!==h.anchorRef||
    receipt.nextPriorRowHash!==next.priorRowHash||receipt.acceptedCount!==p.samples.length||
    receipt.seen!==next.seen||!samePose(receipt.pose,end))return null;
  return Object.freeze({...receipt,pose:copyPose(receipt.pose)});
 }
 function consumePrefix(s,p,next){
  const last=s.frames.find(f=>f.serial===p.throughSerial);
  if(!last||!samePose(last.pose,p.samples.at(-1).pose))return false;
  const elapsed=last.at,h=s.head;
  const frames=s.frames.filter(f=>f.serial>p.throughSerial).map(f=>
   Object.freeze({serial:f.serial,at:f.at-elapsed,pose:f.pose}));
  s.head=next;s.frames=frames;s.elapsed-=elapsed;s.pending=null;persistedSerial=null;
  // Never overwrite a checkpoint already saved by a previous completed
  // acknowledgement of this head. Keep current memory and the old recovery
  // record if exact durable suffix ownership cannot be established.
  if(storage&&!storageBlocked)try{
   if(storage.getItem(PREFIX+next.priorRowHash)!==null)storageBlocked=true;
  }catch{storageBlocked=true}
  // Do not assign global coordinates or overwrite the reached local view.
  // The retained suffix (if any) still needs its own original receipt.
  const persisted=save(true);
  if(persisted)try{storage?.removeItem(PREFIX+h.priorRowHash)}catch{}
  return true;
 }
 async function acceptOriginalReceipt(rawReceipt,nextOwnerHead){
  const s=state,p=s?.pending,epoch=sessionEpoch;
  if(!s||!p||confirming||preparing||typeof verifyReceipt!=='function')return false;
  confirming=true;
  try{
   const next=await verifiedHead(nextOwnerHead,epoch);
   if(!next||state!==s||s.pending!==p)return false;
   const receipt=matchingReceipt(rawReceipt,s,next),request=payload(s.head,p);
   // The original owner must cryptographically verify this exact server
   // receipt/context. HTTP success, client coordinates, same apparent
   // position or a delayed heartbeat never consume a pending prefix.
   if(!receipt||await digest(request)!==p.payloadHash||state!==s||s.pending!==p||
     await verifyReceipt(receipt,request,s.head,next)!==true||state!==s||s.pending!==p)return false;
   return consumePrefix(s,p,next);
  }catch{return false}
  finally{confirming=false}
 }
 // A server commit may have succeeded just before a tab reload. The owner
 // must provide a verified historical head solely as receipt context, plus
 // the actual new verified head and exact committed receipt. Never arm
 // ordinary capture using historical authority, even when old storage exists.
 async function recoverOriginalReceipt(rawReceipt,previousOwnerHead,nextOwnerHead){
  if(state||!storage||opening||preparing||confirming||typeof verifyReceipt!=='function')return null;
  const epoch=sessionEpoch;
  confirming=true;
  try{
   const [old,next]=await Promise.all([verifiedHead(previousOwnerHead,epoch,'receipt-previous-head'),
    verifiedHead(nextOwnerHead,epoch)]);
   if(!old||!next||epoch!==sessionEpoch||state||!sameBinding(old,next))return null;
   const raw=storage.getItem(PREFIX+old.priorRowHash);
   const s=raw?restored(JSON.parse(raw),old):null,p=s?.pending;
   const receipt=s&&matchingReceipt(rawReceipt,s,next);
   if(!s||!p||!receipt)return null;
   const request=payload(old,p);
   if(await digest(request)!==p.payloadHash||epoch!==sessionEpoch||state||
     await verifyReceipt(receipt,request,old,next)!==true||epoch!==sessionEpoch||state)return null;
   // Prefix is confirmed, suffix remains local. After reload, no time is
   // credited until the owner and actual local mount are explicitly aligned
   // again by openVerifiedHead; this does not move or lock the character.
   const existing=storage.getItem(PREFIX+next.priorRowHash);
   if(existing!==null){
    // A prior tab close may have occurred after new checkpoint persistence
    // but before removing the old record. Preserve the exact new record,
    // never rewrite it with the older suffix.
    const newer=restored(JSON.parse(existing),next);if(!newer)return null;
    state=newer;needsLocalResume=true;lastAt=null;persistedSerial=newer.serial;
    return Object.freeze({held:copyPose(newer.held),pendingFrames:newer.frames.length,
     unverifiedLocalOnly:true,receiptConsumed:true,readyForRelease:false});
   }
   state=s;needsLocalResume=true;lastAt=null;
   if(!consumePrefix(s,p,next)){state=null;needsLocalResume=false;return null}
   return Object.freeze({held:copyPose(s.held),pendingFrames:s.frames.length,
    unverifiedLocalOnly:true,receiptConsumed:true,readyForRelease:false});
  }catch{return null}
  finally{confirming=false}
 }
 function flush(){return save(true)}
 function suspend(){sessionEpoch++;lastAt=null;save(true);state=null;persistedSerial=null;lastSaveAt=-Infinity;storageBlocked=false;needsLocalResume=false}
 return Object.freeze({inspectLocalCheckpoint,openVerifiedHead,observeActualFrame,markBreak,prepare,acceptOriginalReceipt,recoverOriginalReceipt,flush,suspend,
  held(claim){return state&&sameBinding(state.head,binding(claim))?copyPose(state.held):null},
  status(claim){return state&&sameBinding(state.head,binding(claim))?Object.freeze({
   pendingFrames:state.frames.length,offered:!!state.pending,breakReason:state.breakReason,needsLocalResume,persistedThroughSerial:persistedSerial,readyForRelease:false}):null}});
}
