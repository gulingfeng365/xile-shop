import {createPublicAppendSceneAdmissionReader} from '../development/society/world63-pop-formal-local-scene-append-compact.mjs';
export const previousRuntimeSHA='a099024eb84e73b8ac26beeddbae93a860c0e0e825b215404d40dbb13c8e0279';
export const sceneStart="async function x1(t,{map:e,observer:o,visibleTiles:n,scope:r,readPosition:A,readAdmission:s,appendScene,publicVisual=false}={},i){";
export const sceneAnchor="g=B.append?await appendScene.readAdmission(t,m):typeof s==\"function\"?await s(t,m,f2):publicVisual?await g10ReadSceneAdmission(t,m,f2):await D0(t,m,f2);";
export const sceneReplacement="g=B.append?(publicVisual&&typeof A!==\"function\"&&typeof s!==\"function\"?await g10ReadAppendVisual(t,m,r,oldShard,B):await appendScene.readAdmission(t,m)):typeof s==\"function\"?await s(t,m,f2):publicVisual?await g10ReadSceneAdmission(t,m,f2):await D0(t,m,f2);";
const enc=new TextEncoder(),sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
const check=(ok,message)=>{if(!ok)throw Error(message)};
export function reviewedAppendInsertion(){
 return 'let g10AppendVisualReader;async function g10ReadAppendVisual(t,q,r,old,append){return (g10AppendVisualReader??=('+createPublicAppendSceneAdmissionReader.toString()+')({resolvePopulation:l2,cidProposal:S5,districtInfo:R2,sceneAuthority:D2,epochSQL:C9})).read(t,q,r,old,append,D2)}';
}
export async function composeAppendVisualRuntime(runtime,{expectedSHA}={}){
 check(expectedSHA===previousRuntimeSHA&&typeof runtime==='string'&&await sha(runtime)===expectedSHA,'wrong verified current scene runtime');
 check(runtime.split(sceneStart).length===2&&runtime.split(sceneAnchor).length===2&&!runtime.includes('g10ReadAppendVisual'),'changed or ambiguous runtime anchors');
 const insertion=reviewedAppendInsertion();
 const next=runtime.replace(sceneStart,()=>insertion+sceneStart).replace(sceneAnchor,()=>sceneReplacement);
 const rollback=current=>{
  check(current===next,'scene runtime changed after candidate');
  const restored=current.replace(insertion+sceneStart,()=>sceneStart).replace(sceneReplacement,()=>sceneAnchor);
  check(restored===runtime,'inexact runtime rollback');return restored;
 };
 check(rollback(next)===runtime,'inverse verification failed');
 return {runtime:next,rollback,report:{before:expectedSHA,after:await sha(next),changedAnchors:2,readOnly:true,serverWrites:0}};
}
