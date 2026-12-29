import {pin} from './current-phase-host.mjs';
import {createCurrentModelClock,currentModelClockAuthority} from './current-phase-clock.mjs';
import {createCurrentPhaseRuntime,currentPhaseRuntimeAuthority} from './current-phase-runtime.mjs';
import {createCurrentPhaseCoordinator} from './current-phase-coordinator.mjs';
import {districts} from './current-phase-districts.mjs';
// Same physical current-life bucket is intentionally supported: immutable
// original opening prefix has GET-only capability, and the output capability
// permits only conditional writes under the disjoint current phase prefix.
const outPrefix='current-phase-v3/'+pin.manifestHash+'/wide-v1/',sourcePrefix='national-life-inputs/'+pin.sourceRoot+'/';
const check=(v,m)=>{if(!v)throw Error(m)};
const keyAllowed=(key,prefix)=>typeof key==='string'&&key.startsWith(prefix)&&key.length<=300&&!key.includes('..')&&!key.includes('//');
export function createScopedModelBuckets({current,source,enabled}){
 check(typeof current?.get==='function'&&typeof current?.put==='function'&&typeof source?.get==='function'&&current!==source&&typeof enabled==='function','required physical bindings');
 const input=Object.freeze({get(key){check(enabled()&&keyAllowed(key,sourcePrefix),'readonly source namespace');return source.get(key)}});
 const opening=Object.freeze({get(key){check(enabled()&&keyAllowed(key,pin.prefix),'readonly opening namespace');return current.get(key)}});
 const archive=Object.freeze({get(key){check(keyAllowed(key,outPrefix),'output namespace');return current.get(key)},put(key,value,options){check(enabled()&&keyAllowed(key,outPrefix)&&options?.onlyIf&&Object.keys(options.onlyIf).length===1&&(options.onlyIf.etagDoesNotMatch==='*'||typeof options.onlyIf.etagMatches==='string'),'conditional output write only');return current.put(key,value,options)}});
 return {input,opening,archive};
}
const enabledFor=env=>env.WORLD63_CURRENT_PHASE_MODE==='owner-approved-current-activity-v3'&&env.WORLD63_CURRENT_PHASE_MANIFEST_HASH===pin.manifestHash&&env.WORLD63_CURRENT_PHASE_CLOSURE_HASH===pin.closureHash&&env.WORLD63_CURRENT_PHASE_SOURCE_ROOT===pin.sourceRoot&&typeof env.WORLD63_CURRENT_PHASE_EXPIRES_REAL_MS==='string'&&/^\d{13}$/.test(env.WORLD63_CURRENT_PHASE_EXPIRES_REAL_MS)&&Date.now()<Number(env.WORLD63_CURRENT_PHASE_EXPIRES_REAL_MS)&&typeof env.WORLD63_CURRENT_PHASE_THROUGH_WORLD_MS==='string'&&/^\d{13}$/.test(env.WORLD63_CURRENT_PHASE_THROUGH_WORLD_MS)&&Number(env.WORLD63_CURRENT_PHASE_THROUGH_WORLD_MS)>pin.anchor[3];
export function createCurrentPhaseWorkerServices(env){
 const enabled=()=>enabledFor(env),scope=createScopedModelBuckets({current:env.XILE_CURRENT_LIFE_R2,source:env.WORLD63_NATIONAL_LIFE_INPUTS,enabled}),readModelClock=createCurrentModelClock({worldClock:env.WORLD_CLOCK,enabled},currentModelClockAuthority);
 const createRuntime=()=>createCurrentPhaseRuntime({...env,WORLD63_NATIONAL_LIFE_INPUTS:scope.input,XILE_CURRENT_LIFE_R2:scope.opening,XILE_CURRENT_PHASE_R2:scope.archive, WORLD63_CURRENT_PHASE_PLAN_CACHE:'validated-v1'},currentPhaseRuntimeAuthority);
 // Only specifically dedicated queue may be bound; no legacy queue names or
 // access to old national-life history worker/control namespaces.
 const queue=env.WORLD63_CURRENT_PHASE_QUEUE_MODE==='dedicated-v1'?env.WORLD63_CURRENT_PHASE_TASKS:null;
 if(env.WORLD63_CURRENT_PHASE_QUEUE_MODE==='dedicated-v1')check(env.WORLD63_CURRENT_PHASE_QUEUE_NAME==='xile-national-current-phase-wide-v1-1h'&&typeof queue?.send==='function'&&typeof queue?.sendBatch==='function','dedicated queue binding mismatch');
 const coordinator=createCurrentPhaseCoordinator({archive:scope.archive,manifestHash:pin.manifestHash,openingWorldMs:pin.anchor[3],throughLimit:Number(env.WORLD63_CURRENT_PHASE_THROUGH_WORLD_MS)||pin.anchor[3]+1,districts,enabled,readModelClock,createRuntime,queue});
 return Object.freeze({enabled,coordinator,readModelClock});
}

