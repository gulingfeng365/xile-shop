// Public read adapter: existing signed endpoint only. No writes, no new route.
import {generatedAdmissionAuthority,readGeneratedAdmission} from './world63-pop-formal-generated-admission.mjs';
import {formalPopDurableAuthority,readFormalPopDurableCounts} from './world63-pop-formal-durable.mjs';
import {unifiedGeneratedAdmissionAuthority,readUnifiedGeneratedAdmission,readUnifiedGeneratedCounts} from './world63-pop-unified-generated-admission.mjs';
const get=(db,sql,...params)=>db.prepare(sql).bind(...params).first(),all=async(db,sql,...params)=>(await db.prepare(sql).bind(...params).all()).results;
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const scopeMarker=async(db,q)=>{
 const tables=await all(db,"SELECT name FROM sqlite_master WHERE type='table' AND name IN ('society_pop_append_tranche_scope','society_pop_append_tranche_shards','society_pop_append_tranche_approvals','society_pop_append_tranche_activations','society_pop_append_tranche_revocations')");
 if(!tables.length)return null;if(tables.length!==5)throw Error('incomplete append schema');
 return await get(db,"SELECT v.tranche_id,a.bitmap_root,EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations r WHERE r.approval_id=v.approval_id) revoked FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_scope a USING(tranche_id) WHERE v.epoch_id=? AND v.epoch_at=?",q.epochId,q.epochAt);
};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function residentProjection(x){
 if(!x)return null;
 const current=x.materialized?x.current:null;
 return {ordinal:x.ordinal,baselineDistrict:x.baselineDistrict,originDistrict:x.originDistrict,registeredGeneration:x.registeredGeneration,
  ...(x.formalRangeAdmitted?{registeredCid:x.registeredCid}:{}),formalRangeAdmitted:x.formalRangeAdmitted,registeredRangeAdmitted:x.registeredRangeAdmitted,
  materializationOpen:x.materializationOpen,admissionSource:x.admissionSource,admissionStatus:x.admissionStatus,materialized:x.materialized,overlayRevision:x.overlayRevision??null,
  current:{age:Number.isFinite(current?.age)?current.age:null,lifeState:typeof current?.lifeState==='string'?current.lifeState:null,reason:x.materialized?'verified-sparse-state-projection':'no-formal-state-overlay'},addedPopulation:0};
}
export async function attachUnifiedPublicPopulationIndex(db,result,authority,legacyAttach){
 if(authority!==generatedAdmissionAuthority||!result?.readOnly||!natural(result.worldVersion)||!natural(result.epochAt)||typeof result.epochId!=='string')return null;
 const q={epochId:result.epochId,epochAt:result.epochAt,worldVersion:result.worldVersion};
 try{
  const prior=await scopeMarker(db,q);
  if(!prior){const original=await legacyAttach(db,result,authority);return same(prior,await scopeMarker(db,q))?original:null}
  const counts=await readUnifiedGeneratedCounts(db,q,unifiedGeneratedAdmissionAuthority);
  if(!counts||counts.appendScopeHash!==prior.tranche_id||counts.appendRevoked!==!!prior.revoked||counts.unclassifiedGeneratedMaterializedRows!==0)return null;
  const durable=await readFormalPopDurableCounts(db,q,formalPopDurableAuthority);
  if(!durable||durable.generatedMaterialized!==counts.rawGeneratedMaterializedRows)return null;
  const policy=await get(db,'SELECT approval_id FROM society_pop_generated_policy WHERE epoch_id=? AND epoch_at=?',q.epochId,q.epochAt);if(!policy)return null;
  let resident=null,legacyResident=null;
  if(result.resident){
   legacyResident=await readGeneratedAdmission(db,{...q,ordinal:result.resident.ordinal},authority);
   resident=await readUnifiedGeneratedAdmission(db,{...q,ordinal:result.resident.ordinal},unifiedGeneratedAdmissionAuthority);
   if(legacyResident&&(!resident||resident.registeredCid!==legacyResident.registeredCid))return null;
  }
  const d=result.district?.district;
  const dc=typeof d==='string'?await readUnifiedGeneratedCounts(db,{...q,originDistrict:d},unifiedGeneratedAdmissionAuthority):null;
  if(typeof d==='string'&&!dc)return null;
  const publicCounts=c=>({baselinePopulation:c.baselinePopulation,firstRangeAdmitted:c.firstRangeAdmitted,appendRangeAdmitted:c.appendRangeAdmitted,registeredRangeTotal:c.registeredRangeTotal,
   activeRangeTotal:c.firstRangeAdmitted+c.appendMaterializationOpenCount,retainedRangeTotal:c.registeredRangeTotal,outsideRegisteredRange:c.outsideRegisteredRange,firstRangeMaterializedRows:c.firstRangeMaterializedRows,
   appendMaterializedRows:c.appendMaterializedRows,rawGeneratedMaterializedRows:c.rawGeneratedMaterializedRows,unclassifiedGeneratedMaterializedRows:c.unclassifiedGeneratedMaterializedRows,actualDuty:null});
  const final=await get(db,"SELECT version FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2");if(final?.version!==q.worldVersion||!same(prior,await scopeMarker(db,q)))return null;
  const {geographyKnownOnlyForVerifiedOrdinalLinks:_,...legacy}=counts.legacy;
  return {...result,formalGeneratedAdmission:{population:counts.baselinePopulation,firstBatchTarget:counts.firstBatchTarget,generatedRangeAdmitted:counts.firstRangeAdmitted,verifiedLinkedOldAtApproval:counts.firstBatchLinkedLegacyAtApproval,...legacy,
   generatedStateMaterialized:counts.firstRangeMaterializedRows,outsideFirstBatchBaseline:counts.baselinePopulation-counts.firstBatchTarget,actualDuty:null,addedPopulation:0,rangeApprovalId:policy.approval_id,formalStateEvents:durable.events,formalStateMaterializedAll:durable.materialized},
   identityBasis:'frozen-index-and-approved-generated-range',...(result.resident?{resident:legacyResident??{...result.resident,formalRangeAdmitted:false,formalAdmissionStatus:'not-admitted-or-unverified'}}:{}),
   unifiedGeneratedAdmission:{...publicCounts(counts),scopeHash:prior.tranche_id,bitmapRoot:prior.bitmap_root,appendRevoked:counts.appendRevoked,appendMaterializationOpen:counts.appendNewMaterializationOpen,
    ...(dc?{district:{originDistrict:d,...publicCounts(dc)}}:{}),...(result.resident?{resident:residentProjection(resident)}:{}),addedPopulation:0,writes:0}};
 }catch{return null}
}
