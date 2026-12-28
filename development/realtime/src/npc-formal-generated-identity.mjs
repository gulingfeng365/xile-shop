// Actual source adapter for the original generated identity owner.
// No enrollment, alias creation, materialization, or generated anchor.
import {readGeneratedAdmission,generatedAdmissionAuthority} from '../../society/world63-pop-formal-generated-admission.mjs';
import {readFormalC38Bridge} from '../../society/world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority} from '../../society/world63-c38-identity-bridge.mjs';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200,N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
export const verifiedNpcIdentitySQL=`SELECT r.origin_district originDistrict,r.receipt_id receiptId,i.state_id stateId
 FROM world63_pop_compact_identity_review_v1 r JOIN world63_pop_initial_simulation_partition_v1 i ON i.receipt_id=r.receipt_id
 JOIN world63_pop_simulation_admission_v1 ad ON ad.receipt_id=r.receipt_id
 WHERE r.receipt_id=?1 AND i.state_id=?2 AND r.epoch_id=?3 AND r.epoch_at=?4 AND ?5 BETWEEN r.first_ordinal AND r.last_ordinal
 AND r.manifest_id=?6 AND r.source_identity_root=?7 AND r.allocation_hash=?8 AND r.base_range_plan_hash=?9 AND r.append_tranche_id=?10
 AND ((instr('0123456789abcdef',lower(substr(hex(i.initialized_bitmap),2*CAST((?5-r.first_ordinal)/8 AS INTEGER)+CASE WHEN (?5-r.first_ordinal)%8<4 THEN 2 ELSE 1 END,1)))-1)&(1<<((?5-r.first_ordinal)%4)))<>0
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=i.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=ad.approval_id)`;
export function createVerifiedGeneratedNpcMotionIdentity({readAdmission=readGeneratedAdmission,readC38=readFormalC38Bridge}={}){
 return async function read(env,q){
  if(!env?.XILE_DB?.prepare||!K(q?.epochId)||!N(q.epochAt,1)||!N(q.ordinal,1,25000000)||!H(q.receiptId)||!H(q.stateId)||!pins.slice(2).every(k=>H(q[k]))||!K(q.originDistrict))return null;
  try{
   const [a,b,row]=await Promise.all([readAdmission(env.XILE_DB,{epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal},generatedAdmissionAuthority),readC38(env),env.XILE_DB.prepare(verifiedNpcIdentitySQL).bind(q.receiptId,q.stateId,q.epochId,q.epochAt,q.ordinal,...pins.slice(2).map(k=>q[k])).first()]);
   if(!a?.formalRangeAdmitted||a.materialized||a.sourceKind!=='generated-npc'||a.originDistrict!==q.originDistrict||a.registeredGeneration!==1||!K(a.registeredCid)||!b?.bridge?.lookup||b.manifestId!==q.manifestId||row?.originDistrict!==q.originDistrict||row.receiptId!==q.receiptId||row.stateId!==q.stateId)return null;
   const original=await b.bridge.lookup({formalOrdinal:q.ordinal},identityBridgeAuthority);
   if(original?.admitted!==true||original.formalCid!==a.registeredCid)return null;
   return Object.freeze({verified:true,source:'formal-generated-motion-identity-v1',active:true,canonicalOverlay:false,epochId:q.epochId,epochAt:q.epochAt,originDistrict:q.originDistrict,ordinal:q.ordinal,cid:a.registeredCid,generation:1,receiptId:q.receiptId,stateId:q.stateId});
  }catch{return null}
 };
}

// For model-preference correspondence only, independently resolve original
// formal ordinal/CID. No member is registered or rebound. Actual motion still
// requires separate compact/anchor/grant proof in the function above.
export function createCanonicalModelIdentityReader({readAdmission=readGeneratedAdmission,readC38=readFormalC38Bridge}={}){
 return async function read(env,q){
  if(!env?.XILE_DB?.prepare||!K(q?.epochId)||!N(q.epochAt,1)||!N(q.ordinal,1,25000000))return null;
  try{const a=await readAdmission(env.XILE_DB,q,generatedAdmissionAuthority),b=await readC38(env);if(!a?.formalRangeAdmitted||!K(a.registeredCid)||!N(a.registeredGeneration,1)||!K(a.originDistrict)||!b?.bridge?.lookup)return null;
   const model=await b.bridge.lookup({formalOrdinal:q.ordinal},identityBridgeAuthority);if(model?.admitted!==true||model.formalCid!==a.registeredCid)return null;
   return Object.freeze({verified:true,canonical:true,active:true,source:'original-C38-generated-identity-read-v1',epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,originDistrict:a.originDistrict,cid:a.registeredCid,generation:a.registeredGeneration});
  }catch{return null}
 };
}
