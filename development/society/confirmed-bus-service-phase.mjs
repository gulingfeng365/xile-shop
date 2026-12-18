// A server-only adapter for a verified bus receipt; no boarding, charges, or writes.
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const scopeKey=x=>typeof x==='string'&&x.length>0&&x.length<=160;
function current(authority){
 if(authority?.ok!==true||!scopeKey(authority.worldEpoch)||!authority.clock)return null;
 try{
  const clock=admittedWorldClock(authority.clock,{dual:true});
  if(clock.protocol!==dualPhaseV1)return null;
  return clock;
 }catch{return null}
}

// Call only after authoritative boarding is verified. At 1.5×, the service
// phase is explicit motionMs, not worldMs/50 or an interval from Date.now().
export function recordConfirmedBusClock(authority){
 const c=current(authority);
 if(!c||c.paused)return null;
 return Object.freeze({clockProtocol:dualPhaseV1,clockEpoch:authority.worldEpoch,
  boardedWorldMs:c.worldMs,boardedMotionMs:c.motionMs,boardedClockRevision:c.revision});
}

// This projects time for an already accepted receipt. The caller must separately
// authenticate its owner, character generation, actual service, and active seat.
export function confirmedBusClockForResume(authority,receipt){
 const c=current(authority);
 if(!c||receipt?.clockProtocol!==dualPhaseV1||receipt.clockEpoch!==authority.worldEpoch||
    !natural(receipt.boardedWorldMs)||!natural(receipt.boardedMotionMs)||
    !natural(receipt.boardedClockRevision)||receipt.boardedClockRevision>c.revision||
    receipt.boardedWorldMs>c.worldMs||receipt.boardedMotionMs>c.motionMs)return null;
 return Object.freeze({boardedPhase:receipt.boardedMotionMs,phase:c.motionMs,paused:c.paused});
}
