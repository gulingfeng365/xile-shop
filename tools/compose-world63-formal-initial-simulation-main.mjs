// Source-only exact-anchor composer. No deployment, network, or database calls.
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x);
function verifyApproval(immutableApproval){
 const fields=['verified','verifiedFormalDatabase','scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs'];
 if(immutableApproval!==null){const a=immutableApproval,renewal=Object.hasOwn(a,'priorScopeDigest')||Object.hasOwn(a,'renewalApprovalReceipt'),fs=renewal?[...fields,'priorScopeDigest','renewalApprovalReceipt']:fields;if(!Object.isFrozen(a)||Object.getPrototypeOf(a)!==Object.prototype||Object.keys(a).length!==fs.length||!fs.every(k=>Object.hasOwn(a,k))||renewal&&(!H(a.priorScopeDigest)||!K(a.renewalApprovalReceipt)||a.renewalApprovalReceipt===a.migrationApprovalReceipt||a.renewalApprovalReceipt===a.initializationApprovalReceipt)||a.verified!==true||a.verifiedFormalDatabase!==true||!H(a.scopeDigest)||!H(a.formalDatabaseHash)||!K(a.jobId)||!K(a.migrationApprovalReceipt)||!K(a.initializationApprovalReceipt)||a.migrationApprovalReceipt===a.initializationApprovalReceipt||!Number.isSafeInteger(a.issuedRealMs)||!Number.isSafeInteger(a.expiresRealMs)||a.expiresRealMs<=a.issuedRealMs||a.expiresRealMs-a.issuedRealMs>6*3600000)throw Error('separate verified schema and initialization authorization required')}
}
export function composeFormalInitialSimulationMain(source,expectedSHA,immutableApproval=null){
 if(typeof source!=='string'||!H(expectedSHA)||sha(source)!==expectedSHA)throw Error('exact official main hash required');
 verifyApproval(immutableApproval);
 const off=name=>'if(true||!o.'+name+'||o.'+name+'==="disabled")';
 for(const x of ['WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE'])if(source.split(off(x)).length!==3)throw Error('prior bounded pilot not compiled OFF: '+x);
 if(source.includes('XileFormalNational600kPromise')&&source.split(off('WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE')).length!==3)throw Error('national eligibility control must be OFF at composition, independently recompose if authorized');
 const factory='let XileFormalPopulationReviewInspectionPromise;const XileFormalPopulationReviewInspection=()=>XileFormalPopulationReviewInspectionPromise??=Promise.all([import("./pop-formal-population-review-inspection-runtime.mjs"),XileFormalC38()]).then(([M,C])=>M.createFormalPopulationReviewInspection({authorize:A2,readClock:m2,c38:C,populationIndexInfo:XileFormalPop657.populationIndexInfo}));';
 const own='let XileFormalInitialSimulationPromise;const XileFormalInitialSimulation=()=>XileFormalInitialSimulationPromise??=Promise.all([import("./pop-formal-initial-simulation-runtime.mjs"),XileFormalC38()]).then(([M,C])=>M.createFormalPopulationInitializationControl({authorize:A2,c38:C,deploymentApproval:Object.freeze('+JSON.stringify(immutableApproval)+')}));';
 const fail='formalSimulationInitializationOnly:true,canonicalMemberWrites:0,actualActiveResidentsAdded:0,actualEmploymentAdded:0,lifeEventsAdded:0,assetWrites:0,occupancyWrites:0,rightsAuthority:false,continueAllowed:false';
 const renewalGate=immutableApproval&&Object.hasOwn(immutableApproval,'priorScopeDigest')?'o.WORLD63_POP_INITIAL_SIMULATION_RENEWAL!=="owner-approved-renewal-v1"||':'';
 const guard='if('+String(immutableApproval===null)+'||'+renewalGate+'!o.WORLD63_POP_INITIAL_SIMULATION_SCOPE||o.WORLD63_POP_INITIAL_SIMULATION_SCOPE==="disabled")return Response.json({ok:false,code:"not-open",'+fail+'},{status:404,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}});try{const H=await XileFormalInitialSimulation();return await H(r,o)}catch{return Response.json({ok:false,code:"initialization-result-unknown",'+fail+',quarantined:true},{status:503,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}})}';
 const feed='occupation-population-formal-initial-simulation-control',get='if(s&&r.method==="GET"&&i.searchParams.get("feed")==="occupation-population-review-inspection"&&i.searchParams.get("view")==="control"&&i.searchParams.getAll("feed").length===1&&i.searchParams.getAll("view").length===1&&[...i.searchParams.keys()].length===2){',ownGet='if(s&&r.method==="GET"&&i.searchParams.get("feed")==="'+feed+'"&&i.searchParams.get("view")==="control"&&i.searchParams.getAll("feed").length===1&&i.searchParams.getAll("view").length===1&&[...i.searchParams.keys()].length===2){'+guard+'}',post='const _xileOccupationFeeds=s?i.searchParams.getAll("feed"):[];',ownPost='if(_xileOccupationFeeds.includes("'+feed+'")){'+guard+'}';
 const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('exact anchor mismatch');return s.replace(a,b)};
 if(source.includes('XileFormalInitialSimulationPromise')||source.includes(feed))throw Error('already composed');
 const out=once(once(once(source,factory,own+factory),get,ownGet+get),post,post+ownPost);
 if(out.replace(own,'').replace(ownGet,'').replace(ownPost,'')!==source)throw Error('unrelated main mutation');
 return out;
}

// Exact in-place activation/closure when initial controller already exists in
// a combined release. Independently verify current serving source/bindings,
// unified release mutex, and actual immutable approval before ON.
export function replaceFormalInitialSimulationControlMain(source,expectedSHA,{previousCompiledApproval=null,nextCompiledApproval=null}={}){
 if(typeof source!=='string'||!H(expectedSHA)||sha(source)!==expectedSHA)throw Error('exact current main hash required');
 const off=name=>'if(true||!o.'+name+'||o.'+name+'==="disabled")';
 for(const name of ['WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE'])if(source.split(off(name)).length!==3)throw Error('previous writer not closed');
 if(source.includes('XileFormalNational600kPromise')&&source.split(off('WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE')).length!==3)throw Error('national eligibility writer must be closed');
 if(source.includes('XileFormalNationalActivityPromise')&&source.split(off('WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE')).length!==3)throw Error('national activity writer must be closed');
 const factory='let XileFormalPopulationReviewInspectionPromise;const XileFormalPopulationReviewInspection=()=>XileFormalPopulationReviewInspectionPromise??=Promise.all([import("./pop-formal-population-review-inspection-runtime.mjs"),XileFormalC38()]).then(([M,C])=>M.createFormalPopulationReviewInspection({authorize:A2,readClock:m2,c38:C,populationIndexInfo:XileFormalPop657.populationIndexInfo}));';
 const get='if(s&&r.method==="GET"&&i.searchParams.get("feed")==="occupation-population-review-inspection"&&i.searchParams.get("view")==="control"&&i.searchParams.getAll("feed").length===1&&i.searchParams.getAll("view").length===1&&[...i.searchParams.keys()].length===2){',post='const _xileOccupationFeeds=s?i.searchParams.getAll("feed"):[];';
 const fixture=off('WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE').repeat(2)+off('WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE').repeat(2)+'/*replace-A*/'+factory+'/*replace-B*/'+get+'/*replace-C*/'+post+'/*replace-D*/';
 const parts=pin=>{const expanded=composeFormalInitialSimulationMain(fixture,sha(fixture),pin);return [expanded.split('/*replace-A*/')[1].split('/*replace-B*/')[0].replace(factory,''),expanded.split('/*replace-B*/')[1].split('/*replace-C*/')[0].replace(get,''),expanded.split('/*replace-C*/')[1].split('/*replace-D*/')[0].replace(post,'')]};
 const prev=parts(previousCompiledApproval),next=parts(nextCompiledApproval);let out=source,baseOld=source;
 for(let i=0;i<prev.length;i++){if(!prev[i]||out.split(prev[i]).length!==2||baseOld.split(prev[i]).length!==2)throw Error('exact existing initializer anchor mismatch');out=out.replace(prev[i],next[i]);baseOld=baseOld.replace(prev[i],'')}
 let baseNew=out;for(const x of next){if(!x||baseNew.split(x).length!==2)throw Error('exact next initializer anchor mismatch');baseNew=baseNew.replace(x,'')}
 if(baseNew!==baseOld)throw Error('unrelated combined main mutation');return out;
}

// Replace only the exact existing initializer factory and two dispatch
// insertions on a verified CURRENT source. Renewal scope/head proof and
// physical DB verification remain independent publisher responsibilities.
export function recomposeFormalInitialSimulationRenewalMain(source,expectedSHA,{previousCompiledApproval=null,priorDurableApproval,renewalApproval}={}){
 if(typeof source!=='string'||!H(expectedSHA)||sha(source)!==expectedSHA||!Object.isFrozen(priorDurableApproval)||!Object.isFrozen(renewalApproval)||!renewalApproval||!priorDurableApproval)throw Error('exact baseline and independent durable renewal pins required');
 verifyApproval(priorDurableApproval);
 if(!Object.hasOwn(renewalApproval,'renewalApprovalReceipt')||!Object.hasOwn(renewalApproval,'priorScopeDigest')||renewalApproval.priorScopeDigest!==priorDurableApproval.scopeDigest||renewalApproval.issuedRealMs<priorDurableApproval.expiresRealMs||renewalApproval.jobId!==priorDurableApproval.jobId||renewalApproval.formalDatabaseHash!==priorDurableApproval.formalDatabaseHash||renewalApproval.migrationApprovalReceipt!==priorDurableApproval.migrationApprovalReceipt||renewalApproval.initializationApprovalReceipt!==priorDurableApproval.initializationApprovalReceipt||renewalApproval.renewalApprovalReceipt===priorDurableApproval.renewalApprovalReceipt)throw Error('renewal does not extend same immutable prior job');
 if(previousCompiledApproval!==null&&(!Object.isFrozen(previousCompiledApproval)||JSON.stringify(previousCompiledApproval)!==JSON.stringify(priorDurableApproval)))throw Error('compiled prior pin differs from durable prior scope');
 return replaceFormalInitialSimulationControlMain(source,expectedSHA,{previousCompiledApproval,nextCompiledApproval:renewalApproval});
}
