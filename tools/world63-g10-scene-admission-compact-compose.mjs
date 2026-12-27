import {createLegacySceneAdmissionReader} from '../development/society/world63-pop-formal-local-scene-admission-compact.mjs';
export const previousRuntimeSHA='8991bc275cdbcfaacc96211f7eacf35d0b4dee41b63fbdfe0cc83ab90f34896c';
export const originalAdmission="async function D0(t,e,o){if(o!==f2)return null;try{let n=l2(e?.ordinal,e);if(!n)return null;let r=await M5(t,`SELECT r.origin_district,r.ranges_json,p.approval_id,p.plan_hash,p.world_version\n  FROM society_pop_generated_ranges r JOIN society_pop_generated_policy p USING(epoch_id,epoch_at) WHERE r.epoch_id=? AND r.epoch_at=? AND r.origin_district=?`,e.epochId,e.epochAt,n.baselineDistrict);if(!r)return null;let A=JSON.parse(r.ranges_json),s=0,i=A.length-1,d=null;for(;s<=i;){let f=s+i>>1,Y=A[f];if(e.ordinal<Y[0])i=f-1;else if(e.ordinal>Y[1])s=f+1;else{d=Y;break}}if(!d)return null;let c={...r,first:d[0],last:d[1]},a=await S5(e),l=await M5(t,`SELECT 1 ok, EXISTS(SELECT 1 FROM society_pop_members z WHERE z.epoch_id=? AND z.epoch_at=? AND z.ordinal=?) stored WHERE EXISTS(SELECT 1 FROM (${C9}) x WHERE x.request_id=? AND x.world_ms=?)\n   AND EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version>=? AND json_extract(w.body,'$.format')=2)\n   AND NOT EXISTS(SELECT 1 FROM society_entities s WHERE kind IN ('npcs','people') AND json_type(body,'$.cid')='text' AND json_extract(body,'$.cid')=?)\n   AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity s WHERE s.epoch_id=? AND s.epoch_at=? AND s.cid=?)\n   AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? AND (m.ordinal=? OR m.cid=?) AND (m.ordinal<>? OR m.cid<>? OR m.source_kind<>'generated-npc' OR m.generation<>1 OR m.source_key<>?))`,e.epochId,e.epochAt,e.ordinal,e.epochId,e.epochAt,c.world_version,a,e.epochId,e.epochAt,a,e.epochId,e.epochAt,e.ordinal,a,e.ordinal,a,n.populationReference);if(l?.ok!==1)return null;let u=l.stored===1,h=u?await E5(t,e,d1):null;return u&&!h?null:{...n,epochId:e.epochId,epochAt:e.epochAt,registeredCid:a,registeredGeneration:1,formalRangeAdmitted:!0,rangeId:c.plan_hash+\":\"+c.first,rangeApprovalId:c.approval_id,rangeRevision:1,originDistrict:c.origin_district,materialized:!!h,overlayRevision:h?.overlayRevision??null,sourceKind:h?.sourceKind??\"generated-npc\",current:h?.current??{...n.current,reason:\"formal-range-identity-no-state-overlay\"},addedPopulation:0}}catch{return null}}";
export const epochSQL="SELECT request_id, world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
export const sceneAnchor="g=B.append?await appendScene.readAdmission(t,m):typeof s==\"function\"?await s(t,m,f2):await D0(t,m,f2);",sceneReplacement="g=B.append?await appendScene.readAdmission(t,m):typeof s==\"function\"?await s(t,m,f2):publicVisual?await g10ReadSceneAdmission(t,m,f2):await D0(t,m,f2);";
const encoder=new TextEncoder();
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
const check=(v,m)=>{if(!v)throw Error(m)};
export function reviewedLegacySceneInsertion(){
 // Resolve bundle dependencies at call time, not at module initialization.
 // The old D0 remains untouched for fixed-origin/materialized-owner callers.
 return 'async function g10ReadSceneAdmission(t,e,o){return ('+
  createLegacySceneAdmissionReader.toString()+')({resolvePopulation:l2,cidProposal:S5,readMember:E5,admissionAuthority:f2,durableAuthority:d1,epochSQL:C9})(t,e,o)}';
}
export async function composeLegacySceneAdmissionRuntime(runtime,{expectedSHA}={}){
 check(typeof runtime==='string'&&expectedSHA===previousRuntimeSHA&&await sha(runtime)===expectedSHA,'wrong verified current scene runtime');
 check(runtime.split(originalAdmission).length===2&&runtime.split(sceneAnchor).length===2&&!runtime.includes('g10ReadSceneAdmission'),'changed or ambiguous runtime anchors');
 const insertion=reviewedLegacySceneInsertion();
 // The only connection is the existing publicVisual legacy default reader:
 // explicit injected readers, append admission and other public/private
 // generated identity functions still use their original logic.
 const next=runtime.replace(originalAdmission,()=>originalAdmission+insertion).replace(sceneAnchor,()=>sceneReplacement);
 const rollback=current=>{
  check(current===next,'scene runtime changed after candidate');
  const restored=current.replace(originalAdmission+insertion,()=>originalAdmission).replace(sceneReplacement,()=>sceneAnchor);
  check(restored===runtime,'inexact runtime rollback');return restored;
 };
 check(rollback(next)===runtime,'inverse verification failed');
 return {runtime:next,rollback,report:{before:expectedSHA,after:await sha(next),changedAnchors:2,readOnly:true,extraRequests:0,serverWrites:0}};
}
