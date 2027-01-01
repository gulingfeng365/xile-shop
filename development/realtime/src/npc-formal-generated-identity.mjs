// Actual source adapter for the original generated identity owner.
// No enrollment, alias creation, materialization, or generated anchor.
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from '../../society/world63-pop-unified-generated-admission.mjs';
import {readFormalC38Bridge} from '../../society/world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority} from '../../society/world63-c38-identity-bridge.mjs';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200,N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const activeAdmission=(a,q)=>a?.formalRangeAdmitted===true&&a.registeredRangeAdmitted===true&&a.materializationOpen===true&&a.sourceKind==='generated-npc'&&a.epochId===q.epochId&&a.epochAt===q.epochAt&&a.ordinal===q.ordinal&&a.registeredGeneration===1&&K(a.registeredCid)&&K(a.originDistrict)&&(q.originDistrict===undefined||a.originDistrict===q.originDistrict)&&(q.worldVersion===undefined||a.worldVersion===q.worldVersion)&&((a.admissionSource==='first-batch-range-v1'&&a.admissionStatus==='first-range-active')||(a.admissionSource==='append-only-tranche-v1'&&a.admissionStatus==='append-active'));
const exactC38=(r,b,a)=>r?.admitted===true&&r.manifestId===b.manifestId&&r.formalOrdinal===a.ordinal&&r.formalCid===a.registeredCid&&r.generation===a.registeredGeneration&&r.originDistrict===a.originDistrict&&r.materialized===a.materialized&&r.aliasOnly===true&&r.authorizesAssets===false&&r.authorizesEmployment===false&&r.addedPopulation===0&&(a.admissionSource!=='append-only-tranche-v1'||r.admissionSource==='append-only-tranche-v1'&&r.materializationOpen===true&&r.rangeApprovalId===a.rangeApprovalId);
const pinnedC38=(b,q)=>b?.manifestId===q.manifestId&&b.manifest?.epochId===q.epochId&&b.manifest?.epochAt===q.epochAt&&b.manifest?.sourceIdentityRoot===q.sourceIdentityRoot&&b.manifest?.allocationHash===q.allocationHash&&b.manifest?.rangePlanHash===q.baseRangePlanHash;
export const verifiedNpcIdentitySQL=`SELECT r.origin_district originDistrict,r.receipt_id receiptId,i.state_id stateId
 FROM world63_pop_compact_identity_review_v1 r JOIN world63_pop_initial_simulation_partition_v1 i ON i.receipt_id=r.receipt_id
 JOIN world63_pop_simulation_admission_v1 ad ON ad.receipt_id=r.receipt_id
 WHERE r.receipt_id=?1 AND i.state_id=?2 AND r.epoch_id=?3 AND r.epoch_at=?4 AND ?5 BETWEEN r.first_ordinal AND r.last_ordinal
 AND r.manifest_id=?6 AND r.source_identity_root=?7 AND r.allocation_hash=?8 AND r.base_range_plan_hash=?9 AND r.append_tranche_id=?10
 AND ((instr('0123456789abcdef',lower(substr(hex(i.initialized_bitmap),2*CAST((?5-r.first_ordinal)/8 AS INTEGER)+CASE WHEN (?5-r.first_ordinal)%8<4 THEN 2 ELSE 1 END,1)))-1)&(1<<((?5-r.first_ordinal)%4)))<>0
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=i.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=ad.approval_id)
 AND EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=?11 AND json_extract(w.body,'$.format')=2)
 AND EXISTS(SELECT 1 FROM world63_c38_allocation_manifest m WHERE m.manifest_id=r.manifest_id AND m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND json_extract(m.manifest_json,'$.sourceIdentityRoot')=r.source_identity_root AND m.allocation_hash=r.allocation_hash AND m.range_plan_hash=r.base_range_plan_hash AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id))
 AND EXISTS(SELECT 1 FROM society_pop_append_tranche_activations v WHERE v.tranche_id=r.append_tranche_id AND v.epoch_id=r.epoch_id AND v.epoch_at=r.epoch_at AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=v.tranche_id))
 AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND m.ordinal=?5)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND m.cid=?12)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=r.epoch_id AND l.epoch_at=r.epoch_at AND l.cid=?12)
 AND NOT EXISTS(SELECT 1 FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=?12)`;
export function createVerifiedGeneratedNpcMotionIdentity({readAdmission=readUnifiedGeneratedAdmission,readC38=readFormalC38Bridge}={}){
 return async function read(env,q){
  if(!env?.XILE_DB?.prepare||!K(q?.epochId)||!N(q.epochAt,1)||!N(q.ordinal,1,25000000)||!H(q.receiptId)||!H(q.stateId)||!pins.slice(2).every(k=>H(q[k]))||!K(q.originDistrict)||!N(q.worldVersion,1))return null;
  try{
   const [a,b]=await Promise.all([readAdmission(env.XILE_DB,{epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,originDistrict:q.originDistrict,generation:1,worldVersion:q.worldVersion},unifiedGeneratedAdmissionAuthority),readC38(env)]);
   if(!activeAdmission(a,q)||a.materialized!==false||a.baseRangePlanHash!==q.baseRangePlanHash||(a.admissionSource==='append-only-tranche-v1'&&a.trancheId!==q.appendTrancheId)||!b?.bridge?.lookup||!pinnedC38(b,q))return null;
   const original=await b.bridge.lookup({formalOrdinal:q.ordinal},identityBridgeAuthority);
   if(!exactC38(original,b,a))return null;
   // Re-fence after the asynchronous signed original identity read. A changed
   // world, revoked compact/append/manifest scope, or new overlay is never
   // admitted to the generated motion path. The original unified append owner
   // and C38 lookup also check global CID conflicts; this final current-epoch
   // fence uses existing exact ordinal/CID indexes. No index creation or writes.
   const row=await env.XILE_DB.prepare(verifiedNpcIdentitySQL).bind(q.receiptId,q.stateId,q.epochId,q.epochAt,q.ordinal,...pins.slice(2).map(k=>q[k]),q.worldVersion,a.registeredCid).first();
   if(row?.originDistrict!==q.originDistrict||row.receiptId!==q.receiptId||row.stateId!==q.stateId)return null;
   return Object.freeze({verified:true,source:'formal-generated-motion-identity-v1',active:true,canonicalOverlay:false,epochId:q.epochId,epochAt:q.epochAt,originDistrict:q.originDistrict,ordinal:q.ordinal,cid:a.registeredCid,generation:1,receiptId:q.receiptId,stateId:q.stateId,worldVersion:q.worldVersion});
  }catch{return null}
 };
}

// For model-preference correspondence only, independently resolve original
// formal ordinal/CID. No member is registered or rebound. Actual motion still
// requires separate compact/anchor/grant proof in the function above.
export function createCanonicalModelIdentityReader({readAdmission=readUnifiedGeneratedAdmission,readC38=readFormalC38Bridge}={}){
 return async function read(env,q){
  if(!env?.XILE_DB?.prepare||!K(q?.epochId)||!N(q.epochAt,1)||!N(q.ordinal,1,25000000))return null;
  try{const a=await readAdmission(env.XILE_DB,{epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,originDistrict:q.originDistrict,generation:1,worldVersion:q.worldVersion},unifiedGeneratedAdmissionAuthority),b=await readC38(env);if(!activeAdmission(a,q)||!b?.bridge?.lookup||b.manifest?.epochId!==q.epochId||b.manifest?.epochAt!==q.epochAt)return null;
   const model=await b.bridge.lookup({formalOrdinal:q.ordinal},identityBridgeAuthority);if(!exactC38(model,b,a))return null;
   return Object.freeze({verified:true,canonical:true,active:true,source:'original-C38-generated-identity-read-v1',epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,originDistrict:a.originDistrict,cid:a.registeredCid,generation:a.registeredGeneration});
  }catch{return null}
 };
}
