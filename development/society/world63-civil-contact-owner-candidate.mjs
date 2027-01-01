// Preparatory internal CAS candidate for civilian game-road contacts. This
// module is NOT an HTTP route, contact recognizer, clock, authority grant,
// storage adapter, or receipt generator. Its eventual existing traffic owner
// must prove the one actual contact and consume its immutable event in the
// same commit as BOTH existing records. Raw positions and browser damage
// events are not proof. This module alone never writes anything.
import {applyWorld63SceneVitals} from './world63-scene-vitals.mjs';
import {sceneVitals,readWorld63LocationArmor} from './player-scene-condition.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';
import {parkingMotionKey} from './world63-vehicle-parking.mjs';
import {fleet,specialPermit} from '../../site/city2d-fleet.js';
import {collisionDurabilityLoss} from '../../site/city2d-vehicle-durability.js';

export const civilContactOwnerCandidateAuthority=Symbol('internal civilian contact owner candidate, no live binding');
const S=t=>typeof t==='string'&&t.length>0&&t.length<=160&&t.trim()===t,
 N=(t,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(t)&&t>=a&&t<=b,
 H=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
const bad=reason=>({ok:false,reason,candidateOnly:true,writes:0,formalMutationEligible:false});
const terminal=p=>!p||p.deceased===true||p.lifeStatus==='deceased'||p.incident?.stage==='dead'||p.health===0;
const sameLife=(p,row)=>p&&row&&S(p.cid)&&p.cid===row.cid&&N(p.generation??1,1)&&
 (p.generation??1)===row.generation;
const sameFields=(a,b,keys)=>a&&b&&keys.every(k=>a[k]===b[k]);
const frame=['epochId','epochAt','topologyHash','worldVersion','motionMs','worldMs'];
const binding=['kind','room','cid','generation','revision','sourceReceiptId'];
const title=['vehicleInstanceId','plate','purchased','model','city','parkingRevision','condition','sourceReceiptId','motionTitleKey'];

// Generic contact is the existing torso-cover rule. A modern torso slot
// takes precedence over the legacy single covering piece. Pass the selected
// existing piece to the current server reducer and return its wear to that
// SAME slot; unrelated head/leg gear and held riot shield stay untouched.
function torsoContact(victim,proof,clock){
 const gear=readWorld63LocationArmor(victim,'torso'),existing=sceneVitals(victim);
 if(!gear.ok||existing.health===null||existing.natural===null||
    victim.vitals?.protection!=null&&!existing.protection)return null;
 const vitals={...victim.vitals};
 if(gear.armor)vitals.protection={...gear.armor};else delete vitals.protection;
 const result=applyWorld63SceneVitals({...victim,vitals},proof,clock,world63LifePolicy);
 if(!result.applied)return null;
 if(gear.origin==='armor'){
  result.actor.vitals.armor={...victim.vitals.armor,torso:{...gear.armor,durability:result.actor.vitals.protection.durability}};
 }
 if(gear.origin!=='protection'){
  if(Object.hasOwn(victim.vitals??{},'protection'))result.actor.vitals.protection=victim.vitals.protection;
  else delete result.actor.vitals.protection;
 }
 return result;
}

// The future owner supplies an internal immutable event plus the same
// authoritative transaction's driver, victim and vehicle source snapshots.
// A caller handing an event ID or browser packet to an HTTP route must NOT
// be able to construct these arguments or acquire this capability. No
// accepted event is manufactured here or from a proximity-only read.
export function prepareCivilContactOwnerCandidate(state,event,clock,authority){
 if(authority!==civilContactOwnerCandidateAuthority)return bad('owner-required');
 if(!state||!event||event.source!=='server-owned-civil-road-contact-v1'||
    event.kind!=='accepted-ordinary-road-contact'||event.verified!==true||
    !H(event.id)||!N(event.sequence,1)||!['light','heavy','severe'].includes(event.load)||
    !N(event.impactUnits,1,780))return bad('verified-event-required');
 if(!sameFields(state.frame,event.frame,frame)||!S(state.frame.epochId)||!N(state.frame.epochAt,1)||
    !H(state.frame.topologyHash)||!N(state.frame.worldVersion,1)||!N(state.frame.motionMs)||
    !N(state.frame.worldMs,state.frame.epochAt)||clock?.worldMs!==state.frame.worldMs||
    clock?.paused!==false||clock?.rate!==50)return bad('frame-changed');
 const d=state.driver,p=state.victim,v=d?.caravan,ds=state.driverSource,ps=state.victimSource,vs=state.vehicleSource;
 if(terminal(d)||terminal(p)||d.suspended||p.suspended||d.cid===p.cid||
    p.modelOnly||p.formalPresence===false||!sameLife(d,ds)||!sameLife(p,ps)||
    ds.kind!=='player'||!['player','registered-npc'].includes(ps.kind)||ds.room!=='street'||ps.room!=='street'||
    !N(ds.revision,1)||!N(ps.revision,1)||!S(ds.sourceReceiptId)||!S(ps.sourceReceiptId)||
    !sameFields(ds,event.driver,binding)||!sameFields(ps,event.victim,binding))return bad('subject-changed');
 if(!v||v.waterIncident&&['wading','stalled','rescue-requested'].includes(v.waterIncident.stage)||v.waterIncident?.recoveryDeparturePending||!fleet[v.model]||specialPermit(v.model)||!S(v.vehicleInstanceId)||!S(v.plate)||
    !N(v.purchased,0,clock.worldMs)||!N(v.condition,1,100)||!N(v.city)||
    v.vehicleParking?.status!=='driving'||!N(v.vehicleParking.revision,1)||!S(vs?.sourceReceiptId)||
    !S(vs.motionTitleKey)||!sameFields(vs,event.vehicle,title)||
    !sameFields(v,vs,['vehicleInstanceId','plate','purchased','model','city','condition'])||
    v.vehicleParking.revision!==vs.parkingRevision||
    parkingMotionKey(v,{cid:d.cid,generation:d.generation??1})!==vs.motionTitleKey||
    (v.rentedUntil!==undefined?!N(v.rentedUntil,clock.worldMs+1):!N(v.insuredUntil,clock.worldMs+1)))return bad('title-changed');
 const mark=state.acceptedEventId;
 if(mark===event.id||state.eventConsumed!==false)return bad('event-replayed');
 const applied=torsoContact(p,{kind:'contact',cid:p.cid,generation:p.generation??1,
  sequence:event.sequence,at:event.frame.worldMs,load:event.load},clock);
 if(!applied)return bad('contact-not-applicable');
 // Existing formal vehicle condition is integral and persisted elsewhere
 // by its owner. Do not establish a second durability account.
 const loss=Math.min(v.condition,Math.ceil(collisionDurabilityLoss(event.impactUnits)));
 if(!N(loss,1,100))return bad('condition-not-applicable');
 return {ok:true,candidateOnly:true,writes:0,formalMutationEligible:false,
  requiresAtomicOriginalOwnerCommit:true,expected:{eventId:event.id,frame:{...state.frame},
   driver:{...ds},victim:{...ps},vehicle:{...vs}},nextDriver:{...d,caravan:{...v,condition:v.condition-loss}},
  nextVictim:applied.actor,vehicleConditionLoss:loss,injury:applied.injury};
}
