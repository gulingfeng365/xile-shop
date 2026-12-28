// Read-only exact formal scene public response privacy patch. The internal
// model, household linking, visual geometry and actual identity are unchanged.
// No network, data operation, publication or full-bundle replacement.
export const moduleName='pop-formal-local-scene-runtime.mjs';
export const internal='modelHouseholdReference:o.household.reference';
export const previous="districtReads:scene.districtReads,modelPlans:plans,entities:scope.worldMs===finalScope.worldMs?scene.entities.filter(q=>allowedIds.has(q.ordinal)&&q.positionAuthority";
export const reviewed="districtReads:scene.districtReads,modelPlans:plans.map(({modelHouseholdReference:_discardG10HouseholdReference,...publicPlan})=>publicPlan),entities:scope.worldMs===finalScope.worldMs?scene.entities.filter(q=>allowedIds.has(q.ordinal)&&q.positionAuthority";
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
const tally=(s,v)=>s.split(v).length-1;
function verify(source,key,other){if(tally(source,internal)!==1||tally(source,key)!==1||tally(source,other)!==0)throw Error('exact internal model and single public reply required')}
export async function composeSceneHouseholdPrivacy(source,pin){
 if(typeof source!=='string'||!/^[a-f0-9]{64}$/.test(pin)||await hash(source)!==pin)throw Error('exact current scene module required');
 verify(source,previous,reviewed);const next=source.replace(previous,()=>reviewed);
 verify(next,reviewed,previous);
 if(next.replace(reviewed,()=>previous)!==source)throw Error('inexact inverse');
 return {module:next,priorSha:pin,candidateSha:await hash(next),moduleName,anchors:1,preservedInternalHouseholdLink:true,restoredExact:true,bindingsChanged:0}
}
export async function restoreSceneHouseholdPrivacy(source,candidateSha,priorSha){
 if(await hash(source)!==candidateSha)throw Error('exact candidate required');
 verify(source,reviewed,previous);const prior=source.replace(reviewed,()=>previous);
 if(await hash(prior)!==priorSha)throw Error('exact prior required');
 verify(prior,previous,reviewed);return prior
}
