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

// A legacy record's stored world deadline keeps its original meaning. A
// versioned recovery never falls back to that deadline if motion proof is
// missing, paused, mismatched to the actor or regressed.
export function world63CombatRecoveryReady(actor,worldNow,legacyDue,clock){
 const confirmed=admitted.has(clock)?clock:null;
 if(!Number.isSafeInteger(worldNow)||confirmed?.paused)return false;
 const vitals=actor?.vitals;
 if(!vitals||!Object.hasOwn(vitals,'combatRecoveryClock'))
  return Number.isSafeInteger(legacyDue)&&worldNow>=legacyDue;
 const stored=vitals.combatRecoveryClock,who=subject(actor);
 if(!confirmed||!who||confirmed.worldMs!==worldNow||
    stored?.mode!==mode||stored.id!==who.id||stored.generation!==who.generation||
    !natural(stored.startedWorldMs)||!natural(stored.startedMotionMs)||!natural(stored.revision)||
    !natural(stored.dueMotionMs)||stored.dueMotionMs!==stored.startedMotionMs+combatRecoverRealMs||
    actor.combatInjuredAt!==stored.startedWorldMs||confirmed.worldMs<stored.startedWorldMs||
    confirmed.revision<stored.revision||confirmed.motionMs<stored.startedMotionMs)return false;
 return confirmed.motionMs>=stored.dueMotionMs;
}
