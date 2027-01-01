// Registered ordinary vehicle path recovery — non-operational planning layer.
// This module NEVER authenticates a caller, issues an anchor, accepts a
// historical movement receipt, or mutates presence/assets/parking/database.
// It must be invoked only by the original owner after authenticating and
// verifying the server-held head. The result is a prospective validation
// plan, not a receipt. Deployment requires the original transactional CAS
// to cover the exact head, identity/title, geometry, epoch and whole path.
const MAX_STEPS=64;
const MIN_STEP_MS=100;
const MAX_STEP_MS=5000;
// Independent proposed raw-frame protocol. It cannot be selected by a
// public request on the unmounted original v1 owner.
const RAW_MAX_STEPS=256,RAW_MIN_STEP_MS=1;
// A bounded server elapsed window is required. No duration is manufactured
// by the client's wall clock; a very long gap must remain pending rather than
// create an unbounded authority grant.
const MAX_WINDOW_MS=MAX_STEPS*MAX_STEP_MS;
const HEX=/^[a-f0-9]{64}$/;
const ID=/^[a-zA-Z0-9_-]{1,128}$/;
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const keys=(o,expected)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&
 Object.keys(o).length===expected.length&&expected.every(k=>Object.hasOwn(o,k));
const must=(ok,reason)=>{if(!ok)throw Error('registered-drive-recovery-'+reason)};
// Original server motion stores atan2-normalized radians, not necessarily
// the client's two-decimal representation. Keep the actual server anchor.
const pose=p=>keys(p,['x','y','angle'])&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&
 finite(p.angle)&&Math.abs(p.angle)<=2*Math.PI;
const samplePose=p=>pose(p)&&Math.abs(p.angle*100-Math.round(p.angle*100))<1e-7;
const clonePose=p=>Object.freeze({x:p.x,y:p.y,angle:p.angle});
const freezeStep=v=>Object.freeze(v);
function matchesOriginalMotionKey(head){
 try{
  const motion=JSON.parse(head.motionKey),title=JSON.parse(head.titleKey);
  return Array.isArray(motion)&&motion.length===8&&Array.isArray(title)&&title.length===5&&
   motion[0]===head.cid&&motion[1]===head.generation&&motion[7]===head.revision&&
   motion[2]===head.vehicleInstanceId&&motion[6]===title[0]&&motion[5]===title[1]&&motion[4]===title[2]&&motion[3]===title[3]&&
   title[4]===(head.accessKind==='rental'?head.accessExpires:null);
 }catch{return false}
}

// Contract, trusted owner-only inputs:
//  head: immutable server-owned receipt snapshot, not any request fields:
//     anchorRef (opaque integrity-bound token of exact original head),
//     cid/generation/titleKey/motionKey/revision/scope/epochId/epochWorldMs,
//     vehicleInstanceId (explicit original instance or legacy null), accessKind ('rental'/'insured'), accessExpires from original title,
//     geometryPin/priorRowHash (exact original paired-row digest), seen (real server receipt time), pose, topSpeed (existing fleet value).
//  now: one real server clock read from the same owner request.
//  verifySegment: original owner verifies endpoints, swept hull, signed
//    geometry and currently relevant dynamic occupancy. No fake fallback.
//    Returns exact {seq,epochId,epochWorldMs,geometryPin,regionKeys} for each
//    verified segment; no boolean shortcut, and regionKeys must cover the whole swept hull.
//  coverPath: original owner resolves every traversed region and returns
//    the same verified geometry/epoch scope plus the exact region union.
//    No server writes are permitted here; commit must recheck it atomically.
//  Request contains only original anchor ref, one stable idempotency id,
//    and contiguous locally recorded samples, not identities, privileges,
//    absolute clocks, model speed, previous server state or authority.
//  A client path remains an untrusted claim. Validation can show it satisfies
//    current constraints; it cannot prove past collisions, game events or time.
function validateEnvelope(head,request,{now}={},raw=false){
 const maxSteps=raw?RAW_MAX_STEPS:MAX_STEPS,minStep=raw?RAW_MIN_STEP_MS:MIN_STEP_MS;
 must(head&&HEX.test(head.anchorRef??'')&&typeof head.cid==='string'&&head.cid&&
  natural(head.generation)&&head.generation>0&&typeof head.titleKey==='string'&&head.titleKey&&
  natural(head.revision)&&head.revision>0&&HEX.test(head.scope??'')&&
  (head.vehicleInstanceId===null||typeof head.vehicleInstanceId==='string'&&head.vehicleInstanceId.length>0&&head.vehicleInstanceId.length<=256)&&
  ['rental','insured'].includes(head.accessKind)&&natural(head.accessExpires)&&head.accessExpires>head.epochWorldMs&&
  typeof head.epochId==='string'&&head.epochId&&natural(head.epochWorldMs)&&HEX.test(head.geometryPin??'')&&
  HEX.test(head.priorRowHash??'')&&typeof head.motionKey==='string'&&matchesOriginalMotionKey(head)&&
  natural(head.seen)&&pose(head.pose)&&finite(head.topSpeed)&&head.topSpeed>0,'owner-head');
 must(natural(now)&&now>head.seen,'owner-clock');
 must(keys(request,raw?['format','anchorRef','requestId','samples']:['anchorRef','requestId','samples'])&&(!raw||request.format==='registered-path-raw-frame-v2')&&request.anchorRef===head.anchorRef&&
  typeof request.requestId==='string'&&ID.test(request.requestId)&&Array.isArray(request.samples)&&
  request.samples.length>=1&&request.samples.length<=maxSteps,'envelope');
 const elapsed=now-head.seen;
 must(elapsed<=MAX_WINDOW_MS,'window');
 const binding=Object.freeze({anchorRef:head.anchorRef,cid:head.cid,generation:head.generation,
  titleKey:head.titleKey,motionKey:head.motionKey,vehicleInstanceId:head.vehicleInstanceId,accessKind:head.accessKind,accessExpires:head.accessExpires,
  revision:head.revision,scope:head.scope,epochId:head.epochId,
  epochWorldMs:head.epochWorldMs,geometryPin:head.geometryPin,priorRowHash:head.priorRowHash,seen:head.seen,pose:clonePose(head.pose),topSpeed:head.topSpeed});
 const budgetSpeed=binding.topSpeed*1.15+20;
 // Validate the entire envelope synchronously before any await; no mutable
 // caller objects survive as authority or alter the requested path mid-read.
 let prior=binding.pose,totalMs=0,totalDistance=0,totalExcessDistance=0;
 const steps=[];
 for(let i=0;i<request.samples.length;i++){
  const sample=request.samples[i];
  must(keys(sample,['seq','durationMs','pose'])&&sample.seq===i+1&&natural(sample.durationMs)&&
   sample.durationMs>=minStep&&sample.durationMs<=MAX_STEP_MS&&samplePose(sample.pose),'sample');
  const p=clonePose(sample.pose),distance=Math.hypot(p.x-prior.x,p.y-prior.y);
  totalMs+=sample.durationMs;totalDistance+=distance;
  // Earlier slow/stationary segments cannot replenish additive tolerance.
  totalExcessDistance+=Math.max(0,distance-budgetSpeed*sample.durationMs/1000);
  // Match the existing server per-sample bound and disallow obtaining a
  // second additive 12-unit tolerance for every subdivided segment.
  must(totalMs<=elapsed&&distance<=Math.min(2400,budgetSpeed*sample.durationMs/1000+12)&&
   totalDistance<=budgetSpeed*totalMs/1000+12&&totalExcessDistance<=12+1e-9,'movement-budget');
  steps.push(freezeStep({seq:sample.seq,durationMs:sample.durationMs,from:prior,to:p}));
  prior=p;
 }
 Object.freeze(steps);
 const requestId=request.requestId;
 const canonicalPayload=JSON.stringify({...(raw?{format:'registered-path-raw-frame-v2'}:{}),anchorRef:binding.anchorRef,requestId,samples:steps.map(step=>({seq:step.seq,durationMs:step.durationMs,pose:step.to}))});
 return Object.freeze({binding,steps,requestId,canonicalPayload,proposedPose:prior,totalMs,totalDistance,totalExcessDistance,now});
}
// The existing v1 planner is unchanged. Raw v2 is deliberately only an
// envelope source candidate; neither exports any movement or commit proof.
export const validateRegisteredDrivePathEnvelope=(head,request,clock)=>validateEnvelope(head,request,clock,false);
export const validateRegisteredDriveRawPathEnvelope=(head,request,clock)=>validateEnvelope(head,request,clock,true);
// Full prospective plan still demands actual complete dynamic source coverage.
// The pure envelope helper above is not an occupancy or commit proof.
export async function planRegisteredDrivePathRecovery(head,request,{now,verifySegment,coverPath}={}){
 must(typeof verifySegment==='function'&&typeof coverPath==='function','owner-geometry');
 const {binding,steps,requestId,canonicalPayload,proposedPose:prior,totalMs,totalDistance,totalExcessDistance}=validateRegisteredDrivePathEnvelope(head,request,{now});
 // Never write an historical seen value: current server clock is the sole
 // prospective final commit time. Existing stationary/parking proof starts
 // afresh; no historic stop, collision or payment is inferred.
 const verifiedRegionKeys=v=>Array.isArray(v)&&v.length>0&&v.length<=MAX_STEPS*16&&v.every(k=>typeof k==='string'&&k.length>0&&k.length<=256)&&new Set(v).size===v.length;
 const frameMatches=v=>v.epochId===binding.epochId&&v.epochWorldMs===binding.epochWorldMs&&v.geometryPin===binding.geometryPin;
 const union=new Set(),segmentFences=[];
 for(const step of steps){
  const result=await verifySegment(step,binding);
  must(keys(result,['seq','epochId','epochWorldMs','geometryPin','regionKeys'])&&result.seq===step.seq&&
   frameMatches(result)&&verifiedRegionKeys(result.regionKeys),'segment-unverified');
  const covered=Object.freeze([...result.regionKeys].sort());
  for(const key of covered)union.add(key);
  must(union.size<=MAX_STEPS*16,'path-region-limit');
  segmentFences.push(Object.freeze({seq:step.seq,regionKeys:covered}));
 }
 Object.freeze(segmentFences);
 const region=await coverPath(steps,binding);
 must(keys(region,['epochId','epochWorldMs','geometryPin','regionKeys'])&&frameMatches(region)&&
  verifiedRegionKeys(region.regionKeys)&&region.regionKeys.length===union.size&&region.regionKeys.every(k=>union.has(k)),'region-coverage');
 const regionKeys=Object.freeze([...region.regionKeys].sort());
 return Object.freeze({
  status:'prospective-review-only',readyForRelease:false,requestId,head:binding,steps,segmentFences,regionKeys,
  // Owner hashes these exact canonical bytes privately before its transactional
  // idempotency check. Never return this private path to public scene clients.
  canonicalPayload,
  proposedPose:prior,proposedSeen:now,proposedStationarySince:now,totalMs,totalDistance,totalExcessDistance,
  // The original owner must perform an atomic same-head read/CAS over every
  // region and deduplicate requestId by exact payload. This layer never
  // asserts that either happened, even if all geometry checks succeeded.
  commitRequires:Object.freeze(['exact-owner-head-cas','original-presence-outfit-record-cas',
   'same-original-vehicle-instance-access-kind-and-expiry','current-world-epoch-and-full-geometry-pin','all-per-segment-traversed-region-fences',
   'same-idempotency-key-exact-payload','postcommit-authoritative-receipt-read'])
 });
}
