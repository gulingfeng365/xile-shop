// Exact-anchor source-only compose for existing R896 protected national owner.
// Caller verifies actual live version, physical XILE_DB binding and release lock.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const currentModelRuntimeModule='pop-formal-current-activity-owner-runtime.mjs';
export const currentModelPrivateModule='pop-formal-current-activity-private.mjs';
const factory='let XileFormalNationalContinuousPromise;const XileFormalNationalContinuous=()=>XileFormalNationalContinuousPromise??=Promise.all([import("./pop-formal-national-activity-owner-runtime.mjs"),import("./pop-formal-national-activation-private.mjs"),XileFormalC38()]).then(([M,A,C])=>A.nationalPin?.verified===true?M.createFormalNationalContinuousActivityRuntime({authorize:A2,c38:C,readClock:m2,readProcessedClock:async e=>(await XileFormalWorldCatchup()).inspect(e),initializationDeploymentApproval:XileFormalFirstContinuousInitializationPin,nationalPin:A.nationalPin,nationalItems:A.nationalItems,firstScopeRaw:A.firstScopeRaw,firstDeploymentPin:A.firstDeploymentPin}):null);';
const route='formal-national-pop-continuous-activity-national-owner-v1';
export function composeCurrentModelSegmentMain(source,expectedSHA,{enable=false}={}){
 if(typeof source!=='string'||sha(source)!==expectedSHA||source.split(factory).length!==2||source.split(route).length!==3||source.includes(currentModelRuntimeModule)||source.includes(currentModelPrivateModule)||typeof enable!=='boolean')throw Error('exact R896 main/route anchor mismatch');
 const replacement=enable?'let XileFormalNationalContinuousPromise;const XileFormalNationalContinuous=()=>XileFormalNationalContinuousPromise??=Promise.all([import("./'+currentModelRuntimeModule+'"),import("./'+currentModelPrivateModule+'"),XileFormalC38()]).then(([M,A,C])=>M.createCurrentModelSegmentRuntime({authorize:A2,c38:C,readClock:m2,readProcessedClock:async e=>(await XileFormalWorldCatchup()).inspect(e),initializationDeploymentApproval:XileFormalFirstContinuousInitializationPin,privateScopeJson:A.scopeJson,deploymentApproval:A.deploymentApproval,physicalBindingProof:A.physicalBindingProof}));':'const XileFormalNationalContinuous=async()=>null;';
 const main=source.replace(factory,replacement);if(main.replace(replacement,factory)!==source)throw Error('unrelated mutation');
 return {main,mainSha:sha(main),priorMainSha:expectedSHA,defaultOff:!enable,modules:enable?[currentModelRuntimeModule,currentModelPrivateModule]:[],addedRoutes:0,worldClockWritesAdded:false};
}
// Actual scope and signer private key must never be written into GitHub/chat.
// Return one protected server module for in-memory upload only. Deployment
// must separately verify UUID->hash match and all unchanged physical bindings.
export function renderCurrentModelPrivateModule(scopeJson,deploymentApproval,physicalBindingProof){
 if(typeof scopeJson!=='string'||scopeJson.length>1500000||deploymentApproval?.mode!=='formal-population-current-segment-v1'||!physicalBindingProof?.verified||physicalBindingProof.bindingName!=='XILE_DB'||deploymentApproval.databaseHash!==physicalBindingProof.databaseHash)throw Error('private binding proof invalid');
 const s=JSON.parse(scopeJson);if(s.scopeDigest!==deploymentApproval.scopeDigest||s.databaseHash!==deploymentApproval.databaseHash)throw Error('scope pin mismatch');
 const out='export const scopeJson='+JSON.stringify(scopeJson)+';export const deploymentApproval=Object.freeze('+JSON.stringify(deploymentApproval)+');export const physicalBindingProof=Object.freeze('+JSON.stringify(physicalBindingProof)+');';
 return {source:out,sha256:sha(out)};
}
