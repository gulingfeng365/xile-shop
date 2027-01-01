// Source-only exact R1244 current-owner local-scene linkage. The one actual
// signed owner singleton receives a private selected scene read callback.
// No second owner, new route, preview approval, production write or deployment.
import {createHash} from 'node:crypto';
export const originalWorker='0626fefd18b23b17484be030c736afad901048e82f0e99ac75c563ed01b42580';
export const rootWorker='b8c8801bcace89bee8c5ea1eb0d5f56861cd3e85edec88a35aefc9b9ce25b97f';
export const standaloneWorker='dafcddf5027938ba9c131ecb68f10ba7e4c4b76dfaddc41a6d1a709b001c3fea';
export const combinedWorker='6d8e388e286c2f1d1a5c85bd997915d9d8b7638e82cd9324f40f014277aaa8f1';
export const currentOwnerSourceDigests=Object.freeze(['b69cfee926fffcf500d844d1f4002ec4ac5e2d827743a5b7266f9d84923e1b92','cecb9b43227ccfb7d2d79af70e3fd6cd993efb278e55567d2096a5f9744baa63']);
const pairs=[
  [
    "let XileFormalNationalContinuousPromise;const XileFormalNationalContinuous=()=>XileFormalNationalContinuousPromise??=Promise.all([import(\"./pop-formal-current-activity-owner-runtime.mjs\"),import(\"./pop-formal-current-activity-private.mjs\"),XileFormalC38()]).then(([M,A,C])=>M.createCurrentModelSegmentRuntime({authorize:A2,c38:C,readClock:m2,readProcessedClock:async e=>(await XileFormalWorldCatchup()).inspect(e),initializationDeploymentApproval:XileFormalFirstContinuousInitializationPin,privateScopeJson:A.scopeJson,deploymentApproval:A.deploymentApproval,physicalBindingProof:A.physicalBindingProof}));",
    "let XileFormalSelectedCurrentHeads=null;const XileBindFormalSelectedCurrentHeads=read=>{if(XileFormalSelectedCurrentHeads!==null||typeof read!==\"function\")return false;XileFormalSelectedCurrentHeads=read;return true;};let XileFormalNationalContinuousPromise;const XileFormalNationalContinuous=()=>XileFormalNationalContinuousPromise??=Promise.all([import(\"./pop-formal-current-activity-owner-runtime.mjs\"),import(\"./pop-formal-current-activity-private.mjs\"),XileFormalC38()]).then(([M,A,C])=>M.createCurrentModelSegmentRuntime({authorize:A2,c38:C,readClock:m2,readProcessedClock:async e=>(await XileFormalWorldCatchup()).inspect(e),initializationDeploymentApproval:XileFormalFirstContinuousInitializationPin,privateScopeJson:A.scopeJson,deploymentApproval:A.deploymentApproval,physicalBindingProof:A.physicalBindingProof,bindPrivateSelectedCurrentSceneReader:XileBindFormalSelectedCurrentHeads}));const XileFormalSelectedCompactSceneReader=()=>Promise.all([import(\"./pop-formal-current-activity-owner-runtime.mjs\"),XileFormalNationalContinuous().catch(()=>null)]).then(([M,owner])=>owner&&typeof XileFormalSelectedCurrentHeads===\"function\"&&typeof M.createFormalSelectedCompactSceneActivityReader===\"function\"?M.createFormalSelectedCompactSceneActivityReader({loadC38:XileFormalC38,readCurrentModelHeads:XileFormalSelectedCurrentHeads}):null);"
  ],
  [
    "y1,()=>import(\"./pop-formal-national-activity-owner-runtime.mjs\").then(m=>m.createFormalSelectedCompactSceneActivityReader({loadC38:XileFormalC38})),XileFormalMotionEncounter",
    "y1,XileFormalSelectedCompactSceneReader,XileFormalMotionEncounter"
  ]
];
const intervals=Object.freeze([[2531115,2531721],[2535321,2535495]]);
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const requireSource=(s,accepted)=>{if(typeof s!=='string'||!accepted.includes(sha(s)))throw Error('unverified selected current-scene packed source')};
function locate(source,before){
 const i=source.indexOf(before);
 if(i<0||i!==source.lastIndexOf(before))throw Error('selected current-scene anchor missing or ambiguous');
 return i;
}
function editsFor(source){
 return pairs.map(([before,after])=>{const start=locate(source,before);return Object.freeze({start,end:start+before.length,before,after})}).sort((a,b)=>a.start-b.start);
}
function splice(source,edits){
 let cursor=0,out='';
 for(const e of edits){
  if(e.start<cursor||source.slice(e.start,e.end)!==e.before)throw Error('selected current-scene overlap or stale source');
  out+=source.slice(cursor,e.start)+e.after;cursor=e.end;
 }
 return out+source.slice(cursor);
}
const inverse=edits=>{let delta=0;return edits.map(e=>{const start=e.start+delta;delta+=e.after.length-e.before.length;return {start,end:start+e.after.length,before:e.after,after:e.before}})};
function verifyEdits(source,owner){
 requireSource(owner,currentOwnerSourceDigests);
 requireSource(source,[originalWorker,rootWorker]);
 const edits=editsFor(source);
 if(sha(source)===originalWorker&&edits.some((e,i)=>e.start!==intervals[i][0]||e.end!==intervals[i][1]))throw Error('selected current-scene original coordinates mismatch');
 return Object.freeze(edits);
}
// For the unified original-coordinate release composer only. The hardened
// owner module MUST be included in the same candidate. Context changes or
// different versions require new exact source proof, not relaxed anchors.
export function r1244SelectedCurrentSceneWorkerEdits(source,currentOwnerSource){
 requireSource(source,[originalWorker]);
 return verifyEdits(source,currentOwnerSource);
}
// Accepts exact original or root #2365 already composed worker. No IO.
export function composeR1244SelectedCurrentSceneWorker(source,currentOwnerSource){
 const edits=verifyEdits(source,currentOwnerSource),candidate=splice(source,edits);
 const before=sha(source),expected=before===originalWorker?standaloneWorker:combinedWorker;
 requireSource(candidate,[expected]);
 const restore=proposal=>{
  requireSource(proposal,[expected]);const restored=splice(proposal,inverse(edits));
  requireSource(restored,[before]);return restored;
 };
 if(restore(candidate)!==source)throw Error('selected current-scene inverse mismatch');
 return Object.freeze({candidate,restore,edits,proof:Object.freeze({original:before,candidate:expected,owner:sha(currentOwnerSource),exactInverse:true,sourceOnly:true,releaseAuthorized:false,officialQa:false,previewBound:false})});
}
