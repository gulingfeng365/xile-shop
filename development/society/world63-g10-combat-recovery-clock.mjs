// Optional server-side phase for the existing nonlethal recovery path.
// This does not create a world clock, a migration, or a recovery right.
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
import {combatRecoverRealMs} from './world63-life-policy.mjs';

export const world63CombatRecoveryClockAuthority=Symbol('trusted World63 combat recovery clock input');
const admitted=new WeakSet();
const natural=v=>Number.isSafeInteger(v)&&v>=0;
const mode='world63-combat-motion-recovery-v1';
const key=value=>typeof value==='string'&&value.length>0&&value.length<=160||natural(value);
const subject=actor=>{
 const id=key(actor?.cid)?actor.cid:actor?.id,generation=actor?.generation??1;
 return key(id)&&Number.isSafeInteger(generation)&&generation>=1?{id,generation}:null;
};

// The host must supply its already admitted provider sample, never request
// data, Date.now(), interpolated client motion, or a historical catch-up target.
export function bindWorld63CombatRecoveryClock(sample,authority){
 if(authority!==world63CombatRecoveryClockAuthority||sample?.protocol!==dualPhaseV1)return null;
 try{
  const clock=admittedWorldClock(sample,{dual:true});
  const token=Object.freeze({worldMs:clock.worldMs,motionMs:clock.motionMs,
   revision:clock.revision,paused:clock.paused});
  admitted.add(token);
  return token;
 }catch{return null}
}

export function beginWorld63MotionRecovery(actor,worldNow,clock){
 const who=subject(actor);
 if(!who||!admitted.has(clock)||clock.paused||clock.worldMs!==worldNow||
    !natural(worldNow)||!natural(clock.motionMs+combatRecoverRealMs))return null;
 return {mode,...who,startedWorldMs:worldNow,startedMotionMs:clock.motionMs,
  dueMotionMs:clock.motionMs+combatRecoverRealMs,revision:clock.revision};
}

// Both the writable recovery and its owner-only display must accept exactly
// the same stored motion record. Paused proof can support a display but never
// a state change; only the caller of the display can authenticate the owner.
function versionedRecovery(actor,worldNow,confirmed){
 const stored=actor?.vitals?.combatRecoveryClock,who=subject(actor);
 if(!confirmed||!who||confirmed.worldMs!==worldNow||
    stored?.mode!==mode||stored.id!==who.id||stored.generation!==who.generation||
    !natural(stored.startedWorldMs)||!natural(stored.startedMotionMs)||!natural(stored.revision)||
    !natural(stored.dueMotionMs)||stored.dueMotionMs!==stored.startedMotionMs+combatRecoverRealMs||
    actor.combatInjuredAt!==stored.startedWorldMs||confirmed.worldMs<stored.startedWorldMs||
    confirmed.revision<stored.revision||confirmed.motionMs<stored.startedMotionMs)return null;
 return stored;
}

// A legacy record's stored world deadline keeps its original meaning. A
// versioned recovery never falls back to that deadline if motion proof is
// missing, paused, mismatched to the actor or regressed.
export function world63CombatRecoveryReady(actor,worldNow,legacyDue,clock){
 const confirmed=admitted.has(clock)?clock:null;
 if(!Number.isSafeInteger(worldNow)||confirmed?.paused)return false;
 const vitals=actor?.vitals;
 if(!vitals||!Object.hasOwn(vitals,'combatRecoveryClock'))
  return Number.isSafeInteger(legacyDue)&&worldNow>=legacyDue;
 const stored=versionedRecovery(actor,worldNow,confirmed);
 return stored!==null&&confirmed.motionMs>=stored.dueMotionMs;
}

const unknown=Object.freeze({state:'unknown',remainingMs:null});
const inactive=Object.freeze({state:'inactive',remainingMs:null});
const legacy=Object.freeze({state:'legacy-world-deadline',remainingMs:null});

// Read-only adapter for a future owner view. The owner identity comes from its
// existing authenticated server lookup, not input submitted by the player.
// This module alone grants no access and never mutates or announces recovery.
export function readWorld63OwnRecovery(actor,worldNow,clock,owner){
 const cid=actor?.cid,generation=actor?.generation===undefined?1:actor.generation;
 if(owner?.verified!==true||typeof cid!=='string'||cid.length===0||cid.length>160||
    !Number.isSafeInteger(generation)||generation<1||owner.cid!==cid||owner.generation!==generation||
    actor.health===0||actor.deceased===true||actor.lifeStatus==='deceased'||actor.incident?.stage==='dead')return unknown;
 if(!actor.combatKnockdown)return inactive;
 if(typeof actor.combatKnockdown!=='object'||actor.health!==1)return unknown;
 if(!actor.vitals||!Object.hasOwn(actor.vitals,'combatRecoveryClock'))
  return natural(actor.combatRecoverAt??actor.combatKnockdown.until)?legacy:unknown;
 const confirmed=admitted.has(clock)?clock:null;
 const stored=versionedRecovery(actor,worldNow,confirmed);
 if(!stored)return unknown;
 const remainingMs=Math.max(0,stored.dueMotionMs-confirmed.motionMs);
 return {state:remainingMs===0?'awaiting-commit':confirmed.paused?'paused':'counting',remainingMs};
}
