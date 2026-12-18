// Offline diagnostic, never a receipt/position authorization or route mount.
// Only the actual motion owner can vet steps and atomically recheck revisions.
// Do not pass request bodies or presence records through this adapter.
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
import {resumableLine} from '../../site/city2d-bus-continuation.js';

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const key=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=128;
const goodScope=s=>key(s?.uid)&&key(s.cid)&&natural(s.generation)&&s.generation>0&&
 key(s.worldEpoch)&&key(s.topologyVersion);
const sameScope=(a,b)=>goodScope(a)&&goodScope(b)&&['uid','cid','generation','worldEpoch','topologyVersion'].every(k=>a[k]===b[k]);
const denied=(code,retryable=false)=>Object.freeze({ok:false,code,retryable});
const validVersion=n=>natural(n);
const footMaxAgeMs=500;
const isolatedSource='authoritative-world63-motion';

function validSeat(s){
 return key(s?.receiptId)&&s.vehicleId===resumableLine&&natural(s.boardedCycle);
}
const sameSeat=(a,b)=>validSeat(a)&&validSeat(b)&&
 ['receiptId','vehicleId','boardedCycle'].every(k=>a[k]===b[k]);

// The shared identity is private, checked by object identity and captured at
// trusted server wiring. A caller must supply a server-owned, current controller
// record and frame emitted by that same owner. Passing this diagnostic does not
// validate geometry, move a cursor, or make any SQL change.
export function makeApricot6MotionHealth({trustedMotionOwner}={}){
 const canCheck=trustedMotionOwner!==null&&typeof trustedMotionOwner==='object';
 return function check({purpose,scope,clock:raw,controller,frame}={}){
  if(!canCheck)return denied('motion-source-unwired');
  if(purpose!=='boarding'&&purpose!=='exit')return denied('motion-purpose-unsupported');
  if(!goodScope(scope)||scope.restricted!==false)return denied('motion-scope-unavailable');
  let clock;
  try{clock=admittedWorldClock(raw,{dual:true})}catch{return denied('motion-clock-unverified',true)}
  if(clock.protocol!==dualPhaseV1)return denied('motion-clock-unverified',true);
  if(clock.paused)return denied('motion-clock-paused',true);
  if(!controller)return denied('motion-controller-unavailable',true);
  if(controller.source!==isolatedSource||controller.owner!==trustedMotionOwner)
   return denied('motion-controller-untrusted');
  if(!sameScope(scope,controller))return denied('motion-controller-scope-changed');
  if(!validVersion(controller.controlRevision)||!validVersion(controller.frameRevision)||
     !validVersion(controller.blockerRevision)||!validVersion(controller.clockRevision))
   return denied('motion-revision-unavailable',true);
  if(controller.clockRevision!==clock.revision)return denied('motion-clock-revision-mismatch',true);
  if(purpose==='boarding'?(controller.mode!=='street-foot'):(controller.mode!=='bus-seat'||!sameSeat(scope.seat,controller.seat)))
   return denied('motion-control-incompatible',true);
  if(!frame)return denied('motion-frame-missing',true);
  if(frame.source!==isolatedSource||frame.owner!==trustedMotionOwner)return denied('motion-frame-untrusted');
  if(!sameScope(scope,frame))return denied('motion-frame-scope-changed');
  if(!validVersion(frame.controlRevision)||!validVersion(frame.frameRevision)||
     !validVersion(frame.blockerRevision)||!validVersion(frame.clockRevision))
   return denied('motion-revision-unavailable',true);
  if(frame.clockRevision!==controller.clockRevision||frame.controlRevision!==controller.controlRevision||
     frame.frameRevision!==controller.frameRevision||frame.blockerRevision!==controller.blockerRevision)
   return denied('motion-revision-mismatch',true);
  if(!natural(frame.motionMs)||!natural(frame.worldMs)||!natural(frame.blockerMotionMs)||!natural(frame.blockerWorldMs)||
     frame.motionMs>clock.motionMs||frame.worldMs>clock.worldMs||
     frame.blockerMotionMs>clock.motionMs||frame.blockerWorldMs>clock.worldMs)
   return denied('motion-frame-invalid-time',true);
  // Blockers must be sampled at the exact authoritative current world and
  // transport phases. Approximate prior foot samples are allowed for boarding
  // only, matching the private cursor's at-most-500-motion-ms contract.
  const age=clock.motionMs-frame.motionMs;
  if(frame.blockerMotionMs!==clock.motionMs||frame.blockerWorldMs!==clock.worldMs||
     (purpose==='boarding'?age>footMaxAgeMs:age!==0||frame.worldMs!==clock.worldMs))
   return denied('motion-frame-expired',true);
  if(frame.mode!==controller.mode||purpose==='exit'&&!sameSeat(scope.seat,frame.seat))
   return denied('motion-control-incompatible',true);
  return Object.freeze({ok:true,state:'ready-for-geometry-check',purpose,
   controlRevision:frame.controlRevision,frameRevision:frame.frameRevision,
   blockerRevision:frame.blockerRevision,footSampleAgeMs:purpose==='boarding'?age:null});
 };
}
