import {sceneInjury,sceneVitals} from './player-scene-condition.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';
import {applyWorld63WaterHazard,clearWaterRescue,waterClockRunning,needsWaterRescue} from './world63-water-hazard.mjs';

const contacts=Object.freeze({light:8,heavy:27,severe:66});
const bounded=(n,l=0,h=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=l&&n<=h;
const isTerminal=actor=>actor.incident?.stage==='dead'||actor.lifeStatus==='deceased'||actor.deceased===true;

// Server-only contract: DO NOT pass raw POST bodies, presence samples, local
// vehicle-contact events, route previews or client wall time here. Callers
// must supply persisted CID and generation, the existing authoritative clock,
// and an ordered proof from their own simulation. A water proof certifies the
// WHOLE interval's depth; endpoints alone cannot establish immersion.
// Pure candidate for the caller's existing compare-and-swap transaction.
// Never stamp a receipt, send a notice or mutate an actor outside that commit.
export function applyWorld63SceneVitals(actor,proof,clock,policy){
 const reject=reason=>({applied:false,reason,actor});
 const waterPath=proof?.kind==='water'||proof?.kind==='care'&&proof.care==='assisted-recovery'&&needsWaterRescue(actor);
 if(policy!==world63LifePolicy||!(waterPath?waterClockRunning(clock):
    clock?.paused===false&&clock.rate===50&&bounded(clock.worldMs)))
  return reject('clock-or-policy');
 if(!actor?.cid||typeof actor.cid!=='string'||isTerminal(actor)||actor.health===0) return reject('unavailable-life');
 const generation=actor.generation??1;
 if(!bounded(generation,1)||proof?.cid!==actor.cid||proof.generation!==generation||
  !bounded(proof.sequence,1)||!bounded(proof.at,0,clock.worldMs))return reject('invalid-proof');
 const source=proof.kind;
 if(!['contact','water','care'].includes(source))return reject('unknown-effect');
 if(source==='water')return applyWorld63WaterHazard(actor,proof,clock,policy);
 const {health,natural,naturalMax,protection}=sceneVitals(actor);
 if(health===null||natural===null||(actor.vitals?.protection!=null&&protection===null))return reject('invalid-vitals');
 const prior=actor.sceneHazard;
 const current=prior?.cid===actor.cid&&prior.generation===generation?prior:null;
 const last=current?.[source];
 if((current?.processedAt??0)>proof.at||last&&(proof.sequence<=last.sequence||proof.at<last.at))return reject('stale-or-replayed');
 let hp=health,shield=natural,durability=protection?.durability;
 const mark={sequence:proof.sequence,at:proof.at};
 function damage(amount,usesGear){
  const gear=usesGear?Math.min(durability??0,amount):0;
  if(durability!==undefined)durability-=gear;
  const absorbed=Math.min(shield,amount-gear);
  shield-=absorbed;
  hp=Math.max(1,hp-(amount-gear-absorbed));
 }
 if(source==='contact'){
  if(!Object.hasOwn(contacts,proof.load))return reject('unknown-load');
  damage(contacts[proof.load],true);
 }else {
  // A qualified server care action explicitly confirms its session; a client
  // hint about a clinic or background time is never sufficient.
  if(proof.care!=='assisted-recovery')return reject('unverified-care');
  hp=Math.min(100,hp+35);
  shield=Math.min(naturalMax,shield+10);
 }
 const hazardBase={...current,cid:actor.cid,generation,processedAt:proof.at,[source]:mark};
 const hazard=source==='care'?clearWaterRescue(hazardBase):hazardBase;
 const next={...actor,health:hp,
  vitals:{...actor.vitals,natural:shield,...(protection?{protection:{...protection,durability}}:{})},
  sceneHazard:hazard};
 if(source==='care'){
  delete next.waterRescue;
  if(next.lakeExposure&&typeof next.lakeExposure==='object')
   next.lakeExposure={...next.lakeExposure,rescue:null};
 }
 return {applied:true,injury:sceneInjury(hp),actor:next};
}
