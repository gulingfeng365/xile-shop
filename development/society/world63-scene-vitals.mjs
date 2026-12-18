import {sceneCondition,sceneInjury,sceneVitals} from './player-scene-condition.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
import {wearProtectiveKit} from './protective-kit.mjs';

const contacts=Object.freeze({light:8,heavy:27,severe:66});
const bounded=(n,l=0,h=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=l&&n<=h;
const minute=60_000,maxWaterSample=6*minute;
const isTerminal=actor=>actor.incident?.stage==='dead'||actor.lifeStatus==='deceased'||actor.deceased===true;

// Server-only contract: DO NOT pass raw POST bodies, presence samples, local
// vehicle-contact events, route previews or client wall time here. Callers
// must supply persisted CID and generation, the existing authoritative clock,
// and an ordered proof from their own simulation. A water proof certifies the
// WHOLE interval's depth; endpoints alone cannot establish immersion.
// Pure candidate for the caller's existing compare-and-swap transaction.
// Never stamp a receipt, send a notice or mutate an actor outside that commit.
export function applyWorld63SceneVitals(actor,proof,clock,policy,{dualPhase=false}={}){
 const reject=reason=>({applied:false,reason,actor});
 if(policy!==world63LifePolicy||clock?.paused!==false||!bounded(clock.worldMs))return reject('clock-or-policy');
 const legacy=clock.rate===50&&clock.protocol===undefined&&clock.motionMs===undefined;
 if(!legacy){
  // Alternate rate is allowed only for the caller's explicit, authorized
  // cutover mode and an otherwise valid authoritative dual-phase clock.
  if(!dualPhase||clock.protocol!==dualPhaseV1)return reject('clock-or-policy');
  try{admittedWorldClock(clock,{dual:true})}catch{return reject('clock-or-policy')}
 }
 if(!actor?.cid||typeof actor.cid!=='string'||isTerminal(actor)||actor.health===0) return reject('unavailable-life');
 const generation=actor.generation??1;
 if(!bounded(generation,1)||proof?.cid!==actor.cid||proof.generation!==generation||
  !bounded(proof.sequence,1)||!bounded(proof.at,0,clock.worldMs))return reject('invalid-proof');
 const source=proof.kind;
 if(!['contact','water','care'].includes(source))return reject('unknown-effect');
 const {health,natural,naturalMax,protection,kit}=sceneVitals(actor);
 if(health===null||natural===null||kit.status==='invalid'||(actor.vitals?.protection!=null&&protection===null))return reject('invalid-vitals');
 const prior=actor.sceneHazard;
 const current=prior?.cid===actor.cid&&prior.generation===generation?prior:null;
 const last=current?.[source];
 if((current?.processedAt??0)>proof.at||last&&(proof.sequence<=last.sequence||proof.at<last.at))return reject('stale-or-replayed');
 let hp=health,shield=natural,durability=protection?.durability,slots=actor.vitals?.protectionSlots;
 const mark={sequence:proof.sequence,at:proof.at};
 function damage(amount,usesGear){
  const wear=usesGear&&kit.status==='valid'?wearProtectiveKit(slots,kit,amount):null;
  const gear=wear?.spent??(usesGear?Math.min(durability??0,amount):0);
  if(wear)slots=wear.record;
  if(durability!==undefined)durability-=gear;
  const absorbed=Math.min(shield,amount-gear);
  shield-=absorbed;
  hp=Math.max(1,hp-(amount-gear-absorbed));
 }
 if(source==='contact'){
  if(!Object.hasOwn(contacts,proof.load))return reject('unknown-load');
  damage(contacts[proof.load],true);
 }else if(source==='water'){
  if(!['dry','shore','deep'].includes(proof.depth)||!bounded(proof.from,0,proof.at-1)||
    proof.at-proof.from>maxWaterSample||last&&proof.from<last.at)return reject('invalid-water-interval');
  // Missing intervals, a confirmed return to shallows, or newly certified
  // training reset uninterrupted deep exposure. No wall-clock catch-up.
  const trained=sceneCondition(actor,proof.from).swimTrained;
  const threshold=trained?30*minute:5*minute;
  const previous=last?.at===proof.from&&last.trained===trained?last.exposure??0:0;
  const total=proof.depth==='deep'?previous+proof.at-proof.from:0;
  if(total>=threshold)damage(Math.floor(total/threshold)*12,false);
  mark.exposure=total%threshold;
  mark.trained=trained;
 }else {
  // A qualified server care action explicitly confirms its session; a client
  // hint about a clinic or background time is never sufficient.
  if(proof.care!=='assisted-recovery')return reject('unverified-care');
  hp=Math.min(100,hp+35);
  shield=Math.min(naturalMax,shield+10);
 }
 return {applied:true,injury:sceneInjury(hp),actor:{...actor,health:hp,
  vitals:{...actor.vitals,natural:shield,...(protection?{protection:{...protection,durability}}:{}),
   ...(kit.status==='valid'?{protectionSlots:slots}:{})},
  sceneHazard:{...current,cid:actor.cid,generation,processedAt:proof.at,[source]:mark}}};
}
