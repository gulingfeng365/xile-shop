// Internal, bounded read-only provenance for one compact C38 individual.
// Compose existing owners, no second identity store, no formal materializer,
// public route, actor/rights/position/settlement authority or source PN.
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {compactIdentityReviewScopeHash,readCompactIdentityReviewLiveScope,formalCompactIdentityReviewAuthority} from './world63-pop-compact-identity-review.mjs';
import {createCompactSimulationAdmission,compactSimulationAdmissionAuthority} from './world63-pop-compact-simulation-admission.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import {createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,ACTIVITY_POLICY,activityNames,formalPopulationActivityApprovalHash} from './world63-pop-national-daily-activity.mjs';

export const compactIndividualProvenanceAuthority=Symbol('private authorized compact individual provenance read');
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const keys=[...pins,'ordinal','originDistrict','worldVersion','processedWorldMs'];
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const S=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const strict=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]),bit=(b,i)=>(b[i>>3]&(1<<(i&7)))!==0;
const noRights=Object.freeze({readOnly:true,writes:0,identityMembersAdded:0,actualResidentsAdded:0,actualEmploymentAdded:0,
 materializationAuthority:false,actorAuthority:false,rightsAuthority:false,authorizesMovement:false,
 authorizesAttendance:false,authorizesHousing:false,authorizesTransaction:false,actualPresence:null,actualPresenceVerified:false});
const deny=code=>({ok:false,code,...noRights});
const pick=(a,ks)=>Object.fromEntries(ks.map(k=>[k,a[k]]));
function valid(q){
 if(!strict(q,keys)||!S(q.epochId)||!N(q.epochAt,1)||!pins.slice(2).every(k=>H(q[k]))||!N(q.ordinal,1)||
 q.ordinal>25000000||!N(q.worldVersion,1)||!N(q.processedWorldMs,q.epochAt)||!S(q.originDistrict))return null;
 const b=resolveGeneratedPopulation(q.ordinal,q);return b&&b.baselineDistrict===q.originDistrict?b:null;
}
const liveExact=(v,q)=>v&&same(v,q,pins)&&v.originDistrict===q.originDistrict&&v.worldVersion===q.worldVersion&&v.processedMs===q.processedWorldMs;
function validPartition(p,q,a){
 if(!p||p.ok!==true||p.contract!=='formal-population-simulation-partition-v1'||!same(p,q,pins)||
 p.originDistrict!==q.originDistrict||p.receiptId!==a.receiptId||p.worldVersion!==q.worldVersion||p.processedWorldMs!==q.processedWorldMs||
 !N(p.count,1)||p.count>512||!N(p.firstOrdinal,1)||p.lastOrdinal!==p.firstOrdinal+p.count-1||q.ordinal<p.firstOrdinal||q.ordinal>p.lastOrdinal||
 !H(p.stateId)||!H(p.stateHash)||!H(p.sourceDigest)||!H(p.currentOverlayDigest)||p.rightsAuthority!==false||
 ![p.initializedBitmap,p.reservedOverlayBitmap,p.currentOverlayBitmap].every(b=>b instanceof Uint8Array&&b.length===Math.ceil(p.count/8)))return false;
 const i=q.ordinal-p.firstOrdinal;
 return !(bit(p.initializedBitmap,i)&&bit(p.reservedOverlayBitmap,i));
}
const partitionSame=(a,b)=>!a&&!b||!!a&&!!b&&same(a,b,['stateId','stateHash','sourceDigest','receiptId','originDistrict','worldVersion','processedWorldMs','currentOverlayDigest','firstOrdinal','count']);
const compatibleAdmission=(a,q,b,expectedScope,cid)=>a?.ok===true&&a.contract==='formal-compact-simulation-admitted-identity-v1'&&a.ordinal===q.ordinal&&a.cid===cid&&a.generation===1&&a.originDistrict===b.baselineDistrict&&a.scopeHash===expectedScope&&H(a.receiptId)&&N(a.admittedWorldVersion,1)&&a.admittedWorldVersion<=q.worldVersion&&a.simulationAdmitted===true&&a.rightsAuthority===false&&a.actualPresenceVerified===false;

// Existing activity reader verifies the immutable tick but doesn't look up
// revocation of the activity approval. Read its exact approval and checkpoint
// together (no new signature, activation, or broad query). An expired historical
// authorization can prove past committed coverage only, never ongoing rights.
const approvalFields=['activityApprovalId','initializationApprovalId','approvalReceipt','policyId',...pins,'originDistrict','firstOrdinal','lastOrdinal','startWorldMs','endWorldMs','issuedRealMs','expiresRealMs'];
export const currentCompactActivityApprovalSQL=`SELECT a.activity_approval_id activityApprovalId,a.initialization_approval_id initializationApprovalId,a.approval_receipt approvalReceipt,a.policy_id policyId,a.epoch_id epochId,a.epoch_at epochAt,a.manifest_id manifestId,a.source_identity_root sourceIdentityRoot,a.allocation_hash allocationHash,a.base_range_plan_hash baseRangePlanHash,a.append_tranche_id appendTrancheId,a.origin_district originDistrict,a.first_ordinal firstOrdinal,a.last_ordinal lastOrdinal,a.start_world_ms startWorldMs,a.end_world_ms endWorldMs,a.issued_real_ms issuedRealMs,a.expires_real_ms expiresRealMs,a.approval_hash approvalHash
 FROM world63_pop_activity_tick_v1 t
 JOIN world63_pop_activity_approval_v1 a ON a.activity_approval_id=t.activity_approval_id AND a.approval_hash=t.approval_hash
 JOIN world63_pop_initial_simulation_partition_v1 p ON p.state_id=t.state_id AND p.receipt_id=t.receipt_id AND p.state_hash=t.state_hash AND p.initialization_approval_id=a.initialization_approval_id
 WHERE t.state_id=?1 AND t.receipt_id=?2 AND t.tick_hash=?3 AND t.sequence=?4 AND t.state_hash=?5 AND t.overlay_digest=?6
 AND t.through_world_ms=?7 AND t.world_version<=?8 AND t.processed_world_ms<=?9
 AND a.origin_district=?10 AND a.first_ordinal<=?11 AND a.last_ordinal>=?12
 AND t.from_world_ms>=a.start_world_ms AND t.through_world_ms<=a.end_world_ms
 AND a.issued_real_ms<=t.approved_real_ms AND t.approved_real_ms<a.expires_real_ms
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=a.activity_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_tick_v1 z WHERE z.state_id=t.state_id AND z.sequence>t.sequence)
 LIMIT 2`;
async function approvalCurrent(db,q,p,t){
 try{
  const a=(await db.prepare(currentCompactActivityApprovalSQL).bind(p.stateId,p.receiptId,t.tickHash,t.sequence,p.stateHash,
    p.currentOverlayDigest,t.throughWorldMs,q.worldVersion,q.processedWorldMs,q.originDistrict,p.firstOrdinal,p.lastOrdinal).all())?.results;
  if(a?.length!==1)return false;const x=a[0];
  return same(x,q,pins)&&x.originDistrict===q.originDistrict&&x.policyId===ACTIVITY_POLICY&&
    x.initializationApprovalId===p.initializationApprovalId&&H(x.approvalHash)&&
    await formalPopulationActivityApprovalHash(pick(x,approvalFields))===x.approvalHash;
 }catch{return false}
}
function activityHeadOK(t,p,q){
 return t&&t.stateId===p.stateId&&t.receiptId===p.receiptId&&H(t.tickHash)&&N(t.sequence,1)&&
 t.currentWorldVersion===q.worldVersion&&t.currentProcessedWorldMs===q.processedWorldMs&&t.currentOverlayDigest===p.currentOverlayDigest&&
 t.projectionCurrent===true&&N(t.throughWorldMs,p.initializationWorldMs+1)&&t.throughWorldMs<=q.processedWorldMs&&
 N(t.worldVersion,1)&&t.worldVersion<=q.worldVersion&&t.formalPresence===false&&t.rightsAuthority===false;
}
const activityOK=(x,q,p,t,cid)=>x?.ok===true&&x.contract==='formal-population-committed-daily-activity-v1'&&same(x,q,pins)&&
 x.stateId===p.stateId&&x.receiptId===p.receiptId&&x.tickHash===t.tickHash&&x.ordinal===q.ordinal&&x.cid===cid&&x.generation===1&&
 x.originDistrict===q.originDistrict&&x.worldMs===t.throughWorldMs&&x.committedThroughWorldMs===t.throughWorldMs&&
 activityNames.includes(x.modelIntent)&&x.simulationOnly===true&&x.formalPresence===false&&x.rightsAuthority===false;

// Internal host must authorize the exact individual and scope, not grant
// generic browser/actor access. Receives no private source PN and never
// creates any member, account, rights, or official world-state action.
export function createCompactIndividualProvenance({c38:C,authorizeIndividualRead}={}){
 const available=typeof authorizeIndividualRead==='function'&&typeof C?.readFormalC38Bridge==='function'&&
   typeof C?.readFormalPopIdentityBatch==='function'&&typeof C?.verifyFormalPopIdentityBatchReceipt==='function';
 const admission=createCompactSimulationAdmission({c38:C,readApprovedReviewScope:async()=>null,readApprovedSimulationScope:async()=>null});
 const state=createFormalPopulationStateInitializer({c38:C,readApprovedInitializationScope:async()=>null});
 const part=(env,q)=>state.readInitializedPartition(env,q,formalPopulationStateAuthority);
 const scheduler=createFormalPopulationActivityScheduler({readInitializedPartition:part,
   readPopulationState:(env,q)=>state.readState(env,q,formalPopulationStateAuthority),readApprovedActivityScope:async()=>null});
 const live=(env,q)=>readCompactIdentityReviewLiveScope(env,q,q.originDistrict,formalCompactIdentityReviewAuthority);
 async function resolve(env,input,authority){
  if(authority!==compactIndividualProvenanceAuthority||!available||!env?.XILE_DB?.prepare||!env.XILE_DB.batch)return deny('authorized-owner-reader-required');
  const q=Object.freeze({...input});const b=valid(q);if(!b)return deny('invalid-ordinal-district-or-scope');
  try{
   const permission=await authorizeIndividualRead(env,q);
   if(permission?.verified!==true||permission.readOnly!==true||!strict(permission.scope,keys)||!same(permission.scope,q,keys))return deny('individual-read-not-authorized');
   const first=await live(env,q);if(!liveExact(first,q))return deny('current-world-or-epoch-mismatch');
   const cid=await generatedFormalCidProposal(q),scopeHash=await compactIdentityReviewScopeHash(q);
   if(!cid||!scopeHash)return deny('canonical-identity-unavailable');
   const iq={...pick(q,pins),ordinal:q.ordinal},a=await admission.lookup(env,iq,compactSimulationAdmissionAuthority);
   if(!compatibleAdmission(a,q,b,scopeHash,cid))return deny('compact-admission-unverified-or-revoked');
   const pq={...pick(q,pins),receiptId:a.receiptId};
   let p=await part(env,pq);
   if(p&&!validPartition(p,q,a))return deny('initialization-scope-changed');
   const offset=p?q.ordinal-p.firstOrdinal:0;
   const projected=p&&bit(p.initializedBitmap,offset)&&!bit(p.reservedOverlayBitmap,offset)&&!bit(p.currentOverlayBitmap,offset);
   let activity=null,head=null;
   if(projected){
    const t=await scheduler.readPartitionHead(env,pq,formalPopulationActivityAuthority);
    if(activityHeadOK(t,p,q)&&await approvalCurrent(env.XILE_DB,q,p,t)){
      const i=await scheduler.readIndividualActivity(env,{...pq,ordinal:q.ordinal,worldMs:t.throughWorldMs},formalPopulationActivityAuthority);
      if(activityOK(i,q,p,t,cid)){activity=i;head=t;}
    }
   }
   // Reuse the canonical archive batch's same-instance receipt and its actual
   // collision/member checks, after the compact read. No guessed source PN.
   const batchQ={...pick(q,pins),originDistrict:q.originDistrict,firstOrdinal:q.ordinal,count:1,
      worldVersion:q.worldVersion,worldMs:q.processedWorldMs};
   const batch=await C.readFormalPopIdentityBatch(env,batchQ,C.formalPopIdentityBatchAuthority),
     proof=await C.verifyFormalPopIdentityBatchReceipt(batch,batchQ,C.formalPopIdentityBatchAuthority),r=batch?.rows?.[0];
   if(batch?.ok!==true||batch.contract!=='formal-pop-identity-batch-v1'||proof?.ok!==true||!H(proof.batchReceipt)||
      batch.batchReceipt!==proof.batchReceipt||!same(batch.scope,q,pins)||batch.scope?.worldVersion!==q.worldVersion||
      !N(batch.scope.worldMs,q.processedWorldMs)||batch.originDistrict!==q.originDistrict||batch.firstOrdinal!==q.ordinal||
      batch.count!==1||batch.rows?.length!==1||batch.writes!==0||r.ordinal!==q.ordinal||r.registeredCid!==cid||
      r.generation!==1||!['first-batch-range-v1','append-only-tranche-v1'].includes(r.admissionSource)||
      typeof r.materialized!=='boolean')return deny('canonical-current-identity-or-collision-unverified');
   // Detect same-version changes too: materialization can consume a sparse
   // row even when the world version has not advanced. Never use a compact
   // schedule for an existing explicit member.
   const lastPart=await part(env,pq),last=await live(env,q);
   if(!liveExact(last,q)||!partitionSame(p,lastPart)||lastPart&&!validPartition(lastPart,q,a))return deny('source-changed-during-read');
   p=lastPart;
   const explicit=r.materialized;
   if(p&&bit(p.currentOverlayBitmap,offset)!==explicit)return deny('canonical-overlay-and-explicit-member-conflict');
   // If a partition disappears, do not derive permission from the missing
   // data. Recheck the admission for a purely identity-only result.
   if(!p&&!compatibleAdmission(await admission.lookup(env,iq,compactSimulationAdmissionAuthority),q,b,scopeHash,cid))return deny('admission-changed-during-read');
   if(head&&!await approvalCurrent(env.XILE_DB,q,p,head))return deny('committed-activity-changed-during-read');
   const lastPermission=await authorizeIndividualRead(env,q);
   if(lastPermission?.verified!==true||lastPermission.readOnly!==true||!strict(lastPermission.scope,keys)||!same(lastPermission.scope,q,keys))return deny('individual-read-authorization-changed');
   if(!liveExact(await live(env,q),q))return deny('source-changed-during-read');
   const reserved=p?(bit(p.reservedOverlayBitmap,offset)||bit(p.currentOverlayBitmap,offset)):null,
    initialized=p?bit(p.initializedBitmap,offset):null;
   const status=explicit?'explicit-existing-member-owner-review-required':reserved?'reserved-canonical-owner-required':
     activity?'compact-committed-model-activity':initialized?'compact-initialized-activity-unverified':'compact-admitted-initialization-unverified';
   return {ok:true,contract:'formal-compact-individual-provenance-v1',status,...pick(q,keys),cid:r.registeredCid,generation:r.generation,
      baselineCity:b.baselineCity,admissionSource:r.admissionSource,identityReviewReceipt:a.receiptId,verifiedIdentityBatchReceipt:proof.batchReceipt,
      identityObservationWorldMs:batch.scope.worldMs,compactAdmissionVerified:true,compactInitialized:initialized,
      reservedByCanonicalOwner:reserved,explicitMemberPresent:explicit,compactModelParticipationEligible:!!(initialized&&!reserved&&!explicit),
      explicitRecordedLifeState:explicit&&['active','injured','recovering','incapacitated'].includes(r.lifeState)?r.lifeState:null,
      compactStateReceipt:p?{stateId:p.stateId,stateHash:p.stateHash,sourceDigest:p.sourceDigest}:null,
      committedModelActivity:activity&&!explicit&&!reserved?{tickHash:head.tickHash,throughWorldMs:head.throughWorldMs,
        modelIntent:activity.modelIntent,coverageThroughCurrentProcessedWorld:head.throughWorldMs===q.processedWorldMs,simulationOnly:true}:null,
      materializationOwnerRequired:!explicit,existingActorDomainOwnerCheckRequired:explicit,actualActiveResident:null,...noRights};
  }catch{return deny('compact-provenance-source-unavailable')}
 }
 return Object.freeze({available,resolve});
}
