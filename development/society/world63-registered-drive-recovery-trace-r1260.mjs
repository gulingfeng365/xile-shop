// Source-only R1260 private client observation journal. No fetch, authority,
// current official activation, or simulated receipt. Reuse the independently
// prepared original raw-v2 request shape from #2398 exactly.
import {prepareOriginalRegisteredRawPathV2} from './world63-registered-drive-recovery-client-contract.mjs';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0;
const ownerKeys=['scope','cid','generation','revision','geometryPin','titleKey'];
const copyOwner=o=>Object.freeze(Object.fromEntries(ownerKeys.map(k=>[k,o[k]])));
const owner=o=>!!o&&H(o.scope)&&typeof o.cid==='string'&&o.cid.length>0&&N(o.generation)&&o.generation>0&&N(o.revision)&&o.revision>0&&H(o.geometryPin)&&typeof o.titleKey==='string'&&o.titleKey.length>0;
const sameOwner=(a,b)=>!!a&&!!b&&ownerKeys.every(k=>a[k]===b[k]);
const sameReceiptOwner=(a,b)=>!!a&&!!b&&ownerKeys.slice(0,-1).every(k=>a[k]===b[k]);
const finitePose=p=>!!p&&[p.x,p.y,p.angle].every(Number.isFinite);
const wirePose=p=>Object.freeze({x:Math.round(p.x),y:Math.round(p.y),angle:Math.round(p.angle%(2*Math.PI)*100)/100});
const validWire=p=>finitePose(p)&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y);
const samePose=(a,b)=>validWire(a)&&validWire(b)&&a.x===b.x&&a.y===b.y&&Math.abs(Math.atan2(Math.sin(a.angle-b.angle),Math.cos(a.angle-b.angle)))<1e-9;
const fail=reason=>Object.freeze({ready:false,reason,writes:0});
// The caller supplies the actual rAF time base; wall/calendar and replay
// clocks are not substitutes. Inactive source cannot construct an anchor.
export function createR1260RegisteredDriveTrace({documentTimeOrigin,capacity=4096}={}){
 if(!Number.isFinite(documentTimeOrigin)||documentTimeOrigin<0||!N(capacity)||capacity<256||capacity>16384)throw Error('invalid private trace bounds');
 let active=null;const issued=new WeakMap();
 function bind(o){
  if(!owner(o))return false;
  if(sameOwner(active?.owner,o))return true;
  // An old life/title stays with its original private owner; callers must
  // retain its checkpoint independently, never import it into a new life.
  if(active)return false;
  active={owner:copyOwner(o),frames:[],nextSeq:1,latest:null,latestRaw:null,truncated:false,reason:null,accepted:null,acceptedOrder:0,issueOrder:0,pending:null};return true;
 }
 function record(o,pose,observedAt){
  if(!sameOwner(active?.owner,o)||!finitePose(pose)||!Number.isFinite(observedAt)||observedAt<0)return null;
  const s=active,p=wirePose(pose);if(!validWire(p))return null;
  // Keep the actual fractional reached display coordinate even if a wire
  // frame is below the timestamp resolution or the pending buffer is full.
  s.latestRaw=Object.freeze({x:pose.x,y:pose.y,angle:pose.angle,observedAt});
  if(s.latest&&Math.floor(observedAt)<=Math.floor(s.latest.observedAt)){
   if(observedAt>=s.latest.observedAt&&samePose(p,s.latest.pose))return s.latest;
   s.truncated=true;s.reason='nonmonotone-actual-frame';return null;
  }
  if(!N(s.nextSeq)||s.nextSeq>=Number.MAX_SAFE_INTEGER){s.truncated=true;s.reason='private-sequence-limit';return null;}
  const f=Object.freeze({seq:s.nextSeq++,observedAt,pose:p});s.latest=f;
  // Do not silently drop any unacknowledged raw observations to make an
  // overly long trace look contiguous. The latest actual endpoint survives
  // separately; a real subsequent owner receipt may cover that endpoint.
  if(s.frames.length<capacity)s.frames.push(f);
  else{s.truncated=true;s.reason='private-trace-capacity';}
  return f;
 }
 function issue(o,actualPresence){
  if(!sameOwner(active?.owner,o)||!finitePose(actualPresence)||!samePose(active.latest?.pose,wirePose(actualPresence)))return null;
  const token=Object.freeze({frameSeq:active.latest.seq});
  issued.set(token,{state:active,frame:active.latest,order:++active.issueOrder});return token;
 }
 function accept(o,token,result){
  const t=issued.get(token),s=active,a=result?.anchor,r=result?.acceptedAnchor;
  if(!t||t.state!==s||!sameOwner(s.owner,o)||t.order<=s.acceptedOrder||
     a?.source!=='world63-own-registered-drive-path-anchor-v1'||r?.source!=='world63-own-registered-drive-anchor-accepted-v1'||
     !H(a.anchorRef)||r.anchorRef!==a.anchorRef||!sameReceiptOwner(s.owner,a)||!sameReceiptOwner(s.owner,r)||
     r.frameSeq!==t.frame.seq||!samePose(a.pose,t.frame.pose)||!samePose(r.pose,t.frame.pose)||
     s.accepted&&r.frameSeq<s.accepted.acceptedAnchor.frameSeq)return false;
  // An uncertain original prefix cannot be replaced by an unrelated new
  // heartbeat. Resolve it using the actual original owner protocol first.
  if(s.pending)return false;
  const i=s.frames.indexOf(t.frame);
  if(i<0&&t.frame!==s.latest)return false;
  if(i>=0)s.frames=s.frames.slice(i);
  else{s.frames=[t.frame];}
  if(t.frame===s.latest){s.truncated=false;s.reason=null;}
  const ownerReceipt=Object.fromEntries(ownerKeys.slice(0,-1).map(k=>[k,s.owner[k]]));
  s.accepted={anchor:Object.freeze({source:a.source,anchorRef:a.anchorRef,...ownerReceipt,pose:Object.freeze({...a.pose})}),
   acceptedAnchor:Object.freeze({source:r.source,anchorRef:r.anchorRef,...ownerReceipt,frameSeq:r.frameSeq,pose:Object.freeze({...r.pose})})};
  s.acceptedOrder=t.order;issued.delete(token);return true;
 }
 function prospective(o,requestId){
  const s=active;if(!sameOwner(s?.owner,o)||!s.accepted)return fail('original-accepted-anchor-missing');
  if(s.pending)return fail('original-prefix-outcome-unresolved');
  if(s.truncated)return fail(s.reason??'original-trace-prefix-not-exact');
  // Take at most the exact leading raw frames of the original genuine
  // dynamic regional two-second/720-unit window. The legacy ordinary five-
  // second ceiling is not a dynamic authorization. The server must still
  // expand this centre envelope for the actual hull and sources. Longer
  // genuine tails remain present, not skipped; their owner is unmounted.
  const first=s.frames[0];if(!first||first.seq!==s.accepted.acceptedAnchor.frameSeq)return fail('original-local-frame-missing');
  let end=1,x0=first.pose.x,x1=x0,y0=first.pose.y,y1=y0;
  while(end<s.frames.length&&end<=256){
   const a=s.frames[end-1].pose,b=s.frames[end].pose;
   const loX=Math.min(x0,b.x),hiX=Math.max(x1,b.x),loY=Math.min(y0,b.y),hiY=Math.max(y1,b.y);
   if(Math.floor(s.frames[end].observedAt)-Math.floor(first.observedAt)>2000||hiX-loX>720||hiY-loY>720||
      Math.hypot(b.x-a.x,b.y-a.y)>40||Math.abs(Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle)))>1.6)break;
   x0=loX;x1=hiX;y0=loY;y1=hiY;end++;
  }
  if(end<2)return fail('original-path-window-exceeded');
  const trace={...s.owner,frames:s.frames.slice(0,end),truncated:false};
  const plan=prepareOriginalRegisteredRawPathV2({trace,...s.accepted,requestId});
  if(!plan.ready)return plan;
  // Stable original request and physical prefix; no actual operation can be
  // invoked by this source. A future owner must explicitly resolve it.
  s.pending=Object.freeze({request:plan.request,anchorRef:s.accepted.anchor.anchorRef,throughFrameSeq:trace.frames.at(-1).seq,throughPose:trace.frames.at(-1).pose});
  return Object.freeze({...plan,throughFrameSeq:s.pending.throughFrameSeq,remainingFrames:s.frames.length-end,latestObserved:s.latestRaw});
 }
 function checkpoint(){
  if(!active)return null;const s=active;
  return Object.freeze({source:'r1260-private-observed-drive-trace-v1',documentTimeOrigin,owner:s.owner,frames:Object.freeze([...s.frames]),latest:s.latest,latestObserved:s.latestRaw,truncated:s.truncated,reason:s.reason,accepted:s.accepted&&Object.freeze({...s.accepted}),pending:s.pending});
 }
 // The current source has no genuine prefix outcome after an ambiguous send.
 // Its pending plan is intentionally never cleared by a clock, retry, local
 // callback, changed role or inferred receipt. A later reviewed actual owner
 // adapter must add explicit authorized outcome resolution before activation.
 return Object.freeze({bind,record,issue,accept,prospective,checkpoint});
}

// Optional future private host adapter. The current packed R1260 stage keeps
// its provider literal null. No request field is added or sent until the
// original owner and dynamic fence are actually mounted and verified.
export function createR1260RegisteredDriveTraceHooks({documentTimeOrigin,capacity}={}){
 const trace=createR1260RegisteredDriveTrace({documentTimeOrigin,...capacity!==undefined?{capacity}:{}});
 let activeOwner=null;const tokens=new WeakMap();
 function observe(o,pose,observedAt){
  if(!owner(o)||activeOwner&&!sameOwner(activeOwner,o)||!trace.bind(o))return null;
  activeOwner??=copyOwner(o);return trace.record(activeOwner,pose,observedAt);
 }
 function issue(sample,scope){
  if(!activeOwner||scope!==activeOwner.scope||sample?.room!=='street'||sample.vehicle!==true||sample.parkingDriving!==true)return null;
  const frame=trace.issue(activeOwner,sample);if(!frame)return null;
  const ticket=Object.freeze({frameSeq:frame.frameSeq});tokens.set(ticket,{frame,owner:activeOwner});return ticket;
 }
 function accept(ticket,result,scope){
  const pending=tokens.get(ticket);
  if(!pending||!sameOwner(activeOwner,pending.owner)||scope!==activeOwner.scope)return false;
  const ok=trace.accept(activeOwner,pending.frame,result);if(ok)tokens.delete(ticket);return ok;
 }
 return Object.freeze({observe,issue,accept,prospective:requestId=>activeOwner?trace.prospective(activeOwner,requestId):fail('original-owner-missing'),checkpoint:()=>trace.checkpoint()});
}
