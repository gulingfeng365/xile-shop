import {actorVitals,applyVitalEvent} from './vitals.mjs';

// Non-graphic fictional injury effects. This server-only reducer does not
// infer injuries from client coordinates, browser contacts or submitted points.
const minute=60000;
export const sceneInjuryRules=Object.freeze({
 'vehicle-jolt':Object.freeze({source:'motion',injury:'bruise',zone:'torso',effect:'environment',points:18,heal:90*minute}),
 'vehicle-impact':Object.freeze({source:'motion',injury:'concussion',zone:'upper',effect:'environment',points:37,heal:12*60*minute}),
 'rough-ground':Object.freeze({source:'environment',injury:'sprain',zone:'limbs',effect:'environment',points:24,heal:6*60*minute}),
 'hard-fall':Object.freeze({source:'environment',injury:'fracture',zone:'limbs',effect:'environment',points:46,heal:48*60*minute}),
 'water-exposure':Object.freeze({source:'environment',injury:'submersion',zone:'whole',effect:'submersion',points:25,heal:12*60*minute}),
});
const keys=['eventId','worldMs','actorCid','scope','source','kind'];
export const validEventAnchor=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:._-]{0,127}$/.test(v);
export function cleanInjuryEnvelope(envelope){
 if(!envelope||typeof envelope!=='object'||Object.keys(envelope).length!==keys.length||
   keys.some(k=>!Object.hasOwn(envelope,k))||!validEventAnchor(envelope.eventId)||!validEventAnchor(envelope.actorCid)
   ||!Number.isSafeInteger(envelope.worldMs)||envelope.worldMs<0||envelope.scope!=='world63')return null;
 const rule=Object.hasOwn(sceneInjuryRules,envelope.kind)&&sceneInjuryRules[envelope.kind];
 if(!rule||envelope.source!==rule.source||!Number.isSafeInteger(envelope.worldMs+rule.heal))return null;
 return Object.fromEntries(keys.map(k=>[k,envelope[k]]))
}
function isProtected(actor,protection){
 return protection===true||actor.protectedRole===true||actor.child===true||actor.pregnant===true||
  Number.isSafeInteger(actor.age)&&(actor.age<18||actor.age>=65);
}
export function applyVerifiedInjury(actor,envelope,{expectedCid,protectedRole=false}={}){
 const e=cleanInjuryEnvelope(envelope);
 if(!e||e.actorCid!==expectedCid||!actor)return {ok:false,code:'evidence-invalid'};
 if(isProtected(actor,protectedRole))return {ok:false,code:'protected-role'};
 if(actorVitals(actor).health===0)return {ok:false,code:'life-ended'};
 const woundBook=actor.structuredInjuries?.actorCid===e.actorCid&&Array.isArray(actor.structuredInjuries.episodes)?actor.structuredInjuries:null;
 if(woundBook?.episodes.some(x=>x.eventId===e.eventId))return {ok:false,code:'event-already-recorded'};
 if(woundBook?.episodes[0]?.worldMs>e.worldMs)return {ok:false,code:'event-order-invalid'};
 const rule=sceneInjuryRules[e.kind];
 const change=applyVitalEvent(actor,{kind:rule.effect,points:rule.points});
 const beforeDurability=change.before.protection?.durability??0;
 const afterDurability=change.after.protection?.durability??0;
 const gearWear=beforeDurability>afterDurability?{assetId:change.before.protection.key,points:beforeDurability-afterDurability}:null;
 const severity=change.after.health===0?'terminal':change.after.injury==='severe'?'severe':
  change.healthLost>0||rule.injury==='fracture'?'moderate':'minor';
 const record={...e,injury:rule.injury,zone:rule.zone,severity,shieldLost:change.shieldLost,
  healthLost:change.healthLost,wornDurabilityLost:gearWear?.points??0,healAt:e.worldMs+rule.heal};
 actor.structuredInjuries={actorCid:e.actorCid,episodes:[record,...(woundBook?.episodes??[])].slice(0,32)};
 return {ok:true,record,vitals:change.after,transition:change.transition,gearWear}
}
export function injurySummary(actor,worldMs){
 if(!Number.isSafeInteger(worldMs)||worldMs<0)return [];
 const records=actor.structuredInjuries?.episodes;
 if(!Array.isArray(records))return [];
 return records.slice(0,16).filter(r=>Number.isSafeInteger(r.worldMs)&&r.worldMs<=worldMs&&Number.isSafeInteger(r.healAt)&&
   Object.hasOwn(sceneInjuryRules,r.kind)&&sceneInjuryRules[r.kind].injury===r.injury).map(r=>({
  kind:r.injury,zone:r.zone,worldMs:r.worldMs,severity:r.severity,
  stage:r.severity==='terminal'?'ended':worldMs>=r.healAt?'recovered':worldMs-r.worldMs>=(r.healAt-r.worldMs)/2?'recovering':'active',
  healthLost:r.healthLost,shieldLost:r.shieldLost,protectionWear:r.wornDurabilityLost
 }));
}
