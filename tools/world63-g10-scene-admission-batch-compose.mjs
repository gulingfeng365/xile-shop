import {batchPublicVisualAdmissionReads} from '../development/society/world63-pop-formal-local-scene-admission-batch.mjs';
export const previousRuntimeSHA='2998d2f5f17216e4502b8ea755a549b6cc302986f24de28089c3b869db892b91';
export const sceneStart="async function x1(t,{map:e,observer:o,visibleTiles:n,scope:r,readPosition:A,readAdmission:s,appendScene,publicVisual=false}={},i){";
export const originalState="h=new Map,appendShards=new Map,f=[],Y=[],p=new Set,D=0,x=0,H=0,w=0;try{",batchState="h=new Map,appendShards=new Map,f=[],Y=[],p=new Set,D=0,x=0,H=0,w=0;const batchVisual=publicVisual&&typeof A!==\"function\"&&typeof s!==\"function\"&&typeof t.batch===\"function\",batchJobs=[];try{";
export const originalRead="let m={epochId:r.epochId,epochAt:r.epochAt,ordinal:S},g=B.append?(publicVisual&&typeof A!==\"function\"&&typeof s!==\"function\"?await g10ReadAppendVisual(t,m,r,oldShard,B):await appendScene.readAdmission(t,m)):typeof s==\"function\"?await s(t,m,f2):publicVisual?await g10ReadSceneAdmission(t,m,f2):await D0(t,m,f2);",batchRead="let m={epochId:r.epochId,epochAt:r.epochAt,ordinal:S};if(batchVisual){batchJobs.push({G,S,B,m,oldShard});continue}let g=B.append?(publicVisual&&typeof A!==\"function\"&&typeof s!==\"function\"?await g10ReadAppendVisual(t,m,r,oldShard,B):await appendScene.readAdmission(t,m)):typeof s==\"function\"?await s(t,m,f2):publicVisual?await g10ReadSceneAdmission(t,m,f2):await D0(t,m,f2);";
export const originalTail="}}if(!await g0(t,r,publicVisual))return J4(\"scene-changed-during-read\");for(const shard of appendShards.values())if(shard&&!await appendScene.stillActive(t,r,shard))return J4(\"scene-changed-during-read\")",batchTail="}}if(batchVisual&&batchJobs.length){const batchValues=await g10BatchSceneVisual(t,batchJobs,r);for(let j=0;j<batchJobs.length;j++){const {G,S,B}=batchJobs[j],g=batchValues[j];if(!g?.formalRangeAdmitted||B.append&&(!g.materializationOpen||g.admissionSource!==\"append-only-tranche-v1\")||g.originDistrict!==G.district||g.rangeApprovalId!==B.approvalId||!g.rangeId?.startsWith(B.planHash+\":\")||!z4(g.registeredCid)||!i4(g.registeredGeneration)||g.registeredGeneration<1||g.ordinal!==S)continue;let y=null;if(g.materialized)typeof A==\"function\"&&(y=U9(e,g,r,await A({cid:g.registeredCid,generation:g.registeredGeneration,ordinal:g.ordinal,scope:r,overlayRevision:g.overlayRevision})));else if(g.sourceKind===\"generated-npc\"&&g.registeredGeneration===1&&z4(g.household?.reference)){let E=publicVisual&&B.append&&G.publicOrigin?appendScene.publicPlan(e,G.publicOrigin,g,r,{poly:J2.get(G.district),candidates:Z5,route:O9,distance:d4,pace:f1}):z9(e,G,g,r);if(E){let b=K9(E,G,g,r);Y.push(b),y=$9(e,G,r,b)}}y&&c.has(e.at(y.x,y.y)?.key)&&(y.formalPresence?w++:H++,f.push(y))}}if(!await g0(t,r,publicVisual))return J4(\"scene-changed-during-read\");for(const shard of appendShards.values())if(shard&&!await appendScene.stillActive(t,r,shard))return J4(\"scene-changed-during-read\")";
const enc=new TextEncoder(),sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
const check=(ok,message)=>{if(!ok)throw Error(message)};
export function reviewedBatchInsertion(){
 return 'async function g10BatchSceneVisual(t,jobs,r){return ('+batchPublicVisualAdmissionReads.toString()+')(t,jobs,(db,j)=>j.B.append?g10ReadAppendVisual(db,j.m,r,j.oldShard,j.B):g10ReadSceneAdmission(db,j.m,f2))}';
}
export async function composePublicVisualBatchRuntime(runtime,{expectedSHA}={}){
 check(expectedSHA===previousRuntimeSHA&&typeof runtime==='string'&&await sha(runtime)===expectedSHA,'wrong verified current scene runtime');
 const insertion=reviewedBatchInsertion(),pairs=[[sceneStart,insertion+sceneStart],[originalState,batchState],[originalRead,batchRead],[originalTail,batchTail]];
 check(!runtime.includes('g10BatchSceneVisual')&&pairs.every(([old])=>runtime.split(old).length===2),'ambiguous or changed scene runtime anchors');
 let next=runtime;for(const [old,newValue] of pairs)next=next.replace(old,()=>newValue);
 const rollback=current=>{
  check(current===next,'scene runtime changed after candidate');
  let restored=current;for(const [old,newValue] of [...pairs].reverse()){check(restored.split(newValue).length===2,'ambiguous inverse');restored=restored.replace(newValue,()=>old)}
  check(restored===runtime,'inexact runtime rollback');return restored;
 };
 check(rollback(next)===runtime,'inverse verification failed');
 return {runtime:next,rollback,report:{before:expectedSHA,after:await sha(next),changedAnchors:pairs.length,readOnly:true,serverWrites:0}};
}
