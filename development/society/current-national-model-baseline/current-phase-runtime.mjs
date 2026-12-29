// Private entry candidate. No fetch route, alarm, queue binding or producer
// registered here. The release integrator must provide a distinct output
// namespace and exact scope after independent approval.
import {openingRoster,child,senior,resting} from '../offline-district-cycle/national-roster.mjs';
import {entryStatus} from '../offline-district-cycle/national-careers.mjs';
import {planWorksites,routeFor} from '../offline-district-cycle/national-worksites.mjs';
import {createSealedCurrentPhaseHost,pin,currentPhaseHostAuthority} from './current-phase-host.mjs';
import {createCurrentModelClock,currentModelClockAuthority} from './current-phase-clock.mjs';
const roster={openingRoster,child,senior,resting,entryStatus,planWorksites,routeFor};
export const currentPhaseRuntimeAuthority=Symbol('private scoped continuous anonymous model runtime');
export async function createCurrentPhaseRuntime(env,authority){
 if(authority!==currentPhaseRuntimeAuthority)throw Error('private runtime');
 const input=env.WORLD63_NATIONAL_LIFE_INPUTS,opening=env.XILE_CURRENT_LIFE_R2,archive=env.XILE_CURRENT_PHASE_R2,worldClock=env.WORLD_CLOCK;
 // Distinct approved physical output must be checked by the release owner;
 // JS object identity rejection is supplemental, not proof of physical separation.
 const enabled=()=>env.WORLD63_CURRENT_PHASE_MODE==='owner-approved-current-activity-v3'&&env.WORLD63_CURRENT_PHASE_MANIFEST_HASH===pin.manifestHash&&env.WORLD63_CURRENT_PHASE_CLOSURE_HASH===pin.closureHash&&env.WORLD63_CURRENT_PHASE_SOURCE_ROOT===pin.sourceRoot&&typeof env.WORLD63_CURRENT_PHASE_EXPIRES_REAL_MS==='string'&&/^\d{13}$/.test(env.WORLD63_CURRENT_PHASE_EXPIRES_REAL_MS)&&Date.now()<Number(env.WORLD63_CURRENT_PHASE_EXPIRES_REAL_MS)&&typeof env.WORLD63_CURRENT_PHASE_THROUGH_WORLD_MS==='string'&&/^\d{13}$/.test(env.WORLD63_CURRENT_PHASE_THROUGH_WORLD_MS)&&Number(env.WORLD63_CURRENT_PHASE_THROUGH_WORLD_MS)>pin.anchor[3]&&input===env.WORLD63_NATIONAL_LIFE_INPUTS&&opening===env.XILE_CURRENT_LIFE_R2&&archive===env.XILE_CURRENT_PHASE_R2&&worldClock===env.WORLD_CLOCK&&!!input&&!!opening&&!!archive&&!!worldClock;
 const readModelClock=createCurrentModelClock({worldClock,enabled},currentModelClockAuthority);
 const host=await createSealedCurrentPhaseHost({input,opening,archive,roster,enabled,readModelClock,planCache:env.WORLD63_CURRENT_PHASE_PLAN_CACHE==='validated-v1'},currentPhaseHostAuthority);
 const throughLimit=Number(env.WORLD63_CURRENT_PHASE_THROUGH_WORLD_MS);
 const cap=args=>{if(!Number.isSafeInteger(args?.target)||args.target>throughLimit)throw Error('target exceeds current model scope');return args};
 return Object.freeze({async continueBatch(args){if(args.target!==undefined)cap(args);const c=await readModelClock();if(!c||c.paused)return {district:args.district,nextFirst:args.first??0,results:[],stop:'clock-inactive',modelOnly:true,formalWrites:0};return host.continueBatch({...args,target:Math.min(args.target??throughLimit,throughLimit,c.epochAt+c.elapsedWorldMs)})},inspectBatch:host.inspectBatch,sealDistrict:args=>host.sealDistrict(cap(args)),sealNational:args=>host.sealNational(cap(args)),readModelClock});
}

