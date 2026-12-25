import {dualPhaseV1} from './world-clock-contract.mjs';
import {lakeFooting} from '../../site/city2d-geometry.js';
import {sceneCondition,sceneInjury,sceneVitals} from './player-scene-condition.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';

const bounded=(n,l=0,h=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=l&&n<=h;
const minute=60_000;
const isTerminal=actor=>actor.incident?.stage==='dead'||actor.lifeStatus==='deceased'||actor.deceased===true;
const pondMarks=new Set(['pond','decorative','decorative-pond','lotus-pond','荷塘']);

// Development drowning rules. Thresholds and per-tick loss match the existing
// scene-vitals water contract so isolated proofs stay comparable. Water never
// spends worn gear. HP stops at 1 while mortality remains disabled.
export const world63WaterHazardRules=Object.freeze({
 untrainedThresholdMs:5*minute,
 trainedThresholdMs:30*minute,
 damagePerThreshold:12,
 maxSampleMs:6*minute,
 hpFloor:1,
 rescueStage:'assisted-return'
});

const zoneOf=value=>{
 if(value==='deep-lake'||value==='deep')return 'deep-lake';
 if(value==='shore'||value==='shallow')return 'shore';
 if(value==='dry'||value==='land')return 'dry';
 if(pondMarks.has(value))return 'decorative-pond';
 return null;
};

// Decorative ponds, lotus pools and any water tile that is not the navigable
// lake never count as drowning water, even if a caller labels the sample deep.
export function classifyLakeSample(tile,x,y){
 if(!tile||!Number.isFinite(x)||!Number.isFinite(y))return 'unknown';
 if(tile.lake!==true)return tile.water||tile.pond?'decorative-pond':'dry';
 const footing=lakeFooting(tile,x,y);
 if(!footing)return 'dry';
 return footing.kind==='deep'?'deep-lake':'shore';
}

export function classifyTrustedWater(proof={}){
 if(!proof||typeof proof!=='object')return 'unknown';
 if(proof.pond===true||proof.decorative===true||pondMarks.has(proof.surface)||
   pondMarks.has(proof.body)||pondMarks.has(proof.waterBody))
  return 'decorative-pond';
 if(proof.tile&&Number.isFinite(proof.x)&&Number.isFinite(proof.y)){
  const sampled=classifyLakeSample(proof.tile,proof.x,proof.y);
  if(sampled!=='unknown')return sampled;
 }
 if(proof.lake===false&&(proof.water===true||proof.depth==='deep'||proof.surface==='deep'||proof.body==='deep'))
  return 'decorative-pond';
 const labeled=zoneOf(proof.surface)??zoneOf(proof.body)??zoneOf(proof.waterBody);
 if(labeled==='decorative-pond')return labeled;
 if(proof.depth==='dry'||labeled==='dry')return 'dry';
 if(proof.depth==='shore'||labeled==='shore')return 'shore';
 if(proof.depth==='deep'||labeled==='deep-lake'){
  if(proof.lake===false)return 'decorative-pond';
  // Legacy scene-vitals proofs certify interval depth without a surface tag.
  // An explicit non-lake flag or pond mark above still fails closed.
  if(proof.lake===true||labeled==='deep-lake'||proof.lake==null&&labeled==null)return 'deep-lake';
 }
 return labeled??'unknown';
}

export function readWaterExposure(actor){
 const generation=actor?.generation??1;
 const cid=typeof actor?.cid==='string'?actor.cid:null;
 const dedicated=actor?.lakeExposure;
 const nested=actor?.sceneHazard?.cid===cid&&actor.sceneHazard.generation===generation
  ?actor.sceneHazard.water:null;
 const source=dedicated?.cid===cid&&dedicated.generation===generation?dedicated:nested;
 const exposure=bounded(source?.exposure,0)?source.exposure:0;
 const trained=source?.trained===true;
 const sequence=bounded(source?.sequence,1)?source.sequence:0;
 const at=bounded(source?.at,0)?source.at:0;
 return {cid,generation,exposure,trained,sequence,at,
  rescue:readWaterRescue(actor)};
}

export function readWaterRescue(actor){
 const generation=actor?.generation??1;
 const cid=typeof actor?.cid==='string'?actor.cid:null;
 if(!cid||!bounded(generation,1))return null;
 const h=actor.sceneHazard,lake=actor.lakeExposure;
 const sameLife=parent=>parent?.cid===cid&&parent.generation===generation;
 const marks=[
  [h,h?.rescue,h?.water?.at],
  [lake,lake?.rescue,lake?.at],
  [h,h?.water?.rescue,h?.water?.at]
 ];
 for(const [parent,mark,fallbackAt] of marks){
  if(!sameLife(parent))continue;
  if(mark==='assisted-return'&&bounded(fallbackAt,0))
   return {kind:'water',stage:'assisted-return',at:fallbackAt,cid,generation};
  if(mark&&typeof mark==='object'&&mark.kind==='water'&&mark.stage==='assisted-return'&&
    mark.cid===cid&&mark.generation===generation&&bounded(mark.at,0))
   return {kind:'water',stage:'assisted-return',at:mark.at,cid,generation};
 }
 return null;
}

export function needsWaterRescue(actor){
 return readWaterRescue(actor)?.stage==='assisted-return';
}

export function clearWaterRescue(sceneHazard){
 if(!sceneHazard||typeof sceneHazard!=='object')return sceneHazard;
 const {rescue,...rest}=sceneHazard;
 const water=rest.water&&typeof rest.water==='object'?(({rescue:_drop,...keep})=>keep)(rest.water):rest.water;
 return {...rest,...(water?{water}:{})};
}

export function applyWaterShieldThenHp(hp,shield,amount){
 const loss=bounded(amount,0)?amount:0;
 const absorbed=Math.min(Math.max(0,shield),loss);
 const nextShield=shield-absorbed;
 const nextHp=Math.max(world63WaterHazardRules.hpFloor,hp-(loss-absorbed));
 return {hp:nextHp,shield:nextShield,absorbed,hpLost:hp-nextHp};
}

export function settleDeepExposure({trained,previousExposure,durationMs}){
 const threshold=trained?world63WaterHazardRules.trainedThresholdMs:world63WaterHazardRules.untrainedThresholdMs;
 const prior=bounded(previousExposure,0)?previousExposure:0;
 const span=bounded(durationMs,0)?durationMs:0;
 const total=prior+span;
 const ticks=Math.floor(total/threshold);
 return {threshold,total,ticks,damage:ticks*world63WaterHazardRules.damagePerThreshold,
  exposure:total%threshold};
}

function matchingHazard(actor,generation){
 const prior=actor.sceneHazard;
 return prior?.cid===actor.cid&&prior.generation===generation?prior:null;
}

function matchingLakeExposure(actor,generation){
 const prior=actor.lakeExposure;
 return prior?.cid===actor.cid&&prior.generation===generation?prior:null;
}

// A clock already admitted by the Worker, never a player command. Water
// thresholds use world time. Never substitute the transport motion phase.
export function waterClockRunning(clock){
 if(clock?.paused!==false||!bounded(clock.worldMs))return false;
 if(clock.rate===50&&clock.protocol===undefined&&clock.motionMs===undefined)return true;
 return (clock.rate===1.5||clock.rate===50)&&clock.protocol===dualPhaseV1&&
  bounded(clock.motionMs)&&bounded(clock.revision);
}

// A narrowly scoped server-only *zero-credit* continuity watermark.
// Caller must prove the actor remained at the exact committed deep foot
// under the same live hold command and exclusive writer lease. No missing
// duration is added, no movement or damage is generated, and a new/revoked
// command, new life, changed pose or longer unproven gap does not qualify.
export function preserveHeldWaterExposure(actor,proof,clock,policy){
 const reject=()=>({applied:false,actor});
 const generation=actor?.generation??1,cid=actor?.cid,last=actor?.lakeExposure,h=actor?.sceneHazard,water=h?.water;
 if(policy!==world63LifePolicy||!waterClockRunning(clock)||!cid||isTerminal(actor)||actor.health<1||
    proof?.kind!=='exclusive-held-gap'||proof.cid!==cid||proof.generation!==generation||
    !bounded(proof.motionGapMs,251,1000)||!bounded(proof.from,0,clock.worldMs-1)||
    proof.at!==clock.worldMs||Math.abs(proof.at-proof.from-proof.motionGapMs*clock.rate)>clock.rate+1||
    !last||last.cid!==cid||last.generation!==generation||last.zone!=='deep-lake'||last.at!==proof.from||
    !h||h.cid!==cid||h.generation!==generation||h.processedAt!==proof.from||!water||water.zone!=='deep-lake'||
    water.sequence!==last.sequence||water.at!==last.at||water.exposure!==last.exposure||water.trained!==last.trained||
    !bounded(last.sequence,1)||!bounded(last.exposure,0)||last.trained!==sceneCondition(actor,proof.from).swimTrained||
    readWaterRescue(actor))return reject();
 const threshold=last.trained?world63WaterHazardRules.trainedThresholdMs:world63WaterHazardRules.untrainedThresholdMs;
 if(last.exposure>=threshold)return reject();
 return {applied:true,actor:{...actor,
  lakeExposure:{...last,at:proof.at,from:proof.at},
  sceneHazard:{...h,processedAt:proof.at,water:{...water,at:proof.at}}}};
}

// Server-only water reducer. Callers must supply a trusted interval proof, the
// persisted CID/generation, the authoritative clock and the development life
// policy. Browser poses, decorative ponds and replayed ticks never write harm.
export function applyWorld63WaterHazard(actor,proof,clock,policy){
 const reject=reason=>({applied:false,reason,actor});
 if(policy!==world63LifePolicy||!waterClockRunning(clock))
  return reject('clock-or-policy');
 if(!actor?.cid||typeof actor.cid!=='string'||isTerminal(actor)||actor.health===0)return reject('unavailable-life');
 const generation=actor.generation??1;
 if(!bounded(generation,1)||proof?.cid!==actor.cid||proof.generation!==generation||
   !bounded(proof.sequence,1)||!bounded(proof.at,0,clock.worldMs))return reject('invalid-proof');
 if(proof.kind!=null&&proof.kind!=='water')return reject('unknown-effect');
 const {health,natural,protection}=sceneVitals(actor);
 if(health===null||natural===null||(actor.vitals?.protection!=null&&protection===null))return reject('invalid-vitals');
 const current=matchingHazard(actor,generation);
 const lastWater=current?.water;
 const lastLake=matchingLakeExposure(actor,generation);
 const last=lastWater??(lastLake?{sequence:lastLake.sequence,at:lastLake.at,exposure:lastLake.exposure,trained:lastLake.trained}:null);
 if((current?.processedAt??0)>proof.at||last&&(proof.sequence<=last.sequence||proof.at<last.at))
  return reject('stale-or-replayed');
 if(!bounded(proof.from,0,proof.at-1)||proof.at-proof.from>world63WaterHazardRules.maxSampleMs||
   last&&proof.from<last.at)return reject('invalid-water-interval');
 const zone=classifyTrustedWater(proof);
 if(zone==='unknown')return reject('unclassified-water');
 const trained=sceneCondition(actor,proof.from).swimTrained;
 const continuous=last?.at===proof.from&&last.trained===trained;
 const previous=continuous&&bounded(last.exposure,0)?last.exposure:0;
 const duration=proof.at-proof.from;
 let hp=health,shield=natural;
 const mark={sequence:proof.sequence,at:proof.at,trained,zone};
 let rescue=readWaterRescue(actor);
 if(zone==='deep-lake'){
  const settled=settleDeepExposure({trained,previousExposure:previous,durationMs:duration});
  if(settled.damage>0){
   const next=applyWaterShieldThenHp(hp,shield,settled.damage);
   hp=next.hp;shield=next.shield;
  }
  mark.exposure=settled.exposure;
  if(hp===world63WaterHazardRules.hpFloor)
   rescue={kind:'water',stage:world63WaterHazardRules.rescueStage,at:proof.at,cid:actor.cid,generation};
 }else{
  // Shore, dry land and decorative ponds break uninterrupted deep exposure.
  mark.exposure=0;
 }
 const waterMark={...mark,...(rescue?{rescue:rescue.stage}:{})};
 const lakeExposure={cid:actor.cid,generation,sequence:proof.sequence,at:proof.at,
  from:proof.from,exposure:mark.exposure,trained,zone,
  rescue:rescue?.stage??null};
 const sceneHazard={...current,cid:actor.cid,generation,processedAt:proof.at,water:waterMark,
  ...(rescue?{rescue}:{})};
 if(!rescue)delete sceneHazard.rescue;
 // Keep rescue on the already-private hazard records. A new top-level field
 // would leak through the current public person projection.
 const nextActor={...actor,health:hp,
  vitals:{...actor.vitals,natural:shield,...(protection?{protection:{...protection}}:{})},
  sceneHazard,lakeExposure};
 delete nextActor.waterRescue;
 return {applied:true,zone,injury:sceneInjury(hp),rescue:rescue??null,actor:nextActor};
}
