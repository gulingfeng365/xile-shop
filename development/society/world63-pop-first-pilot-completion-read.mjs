// Internal read-only completion proof for exactly the first approved 1536.
// Uses the original queue's durable slot/tick/claim-outcome, never an HTTP
// success string or expired scope as a new approval.
export const firstPilotCompletionReadAuthority=Symbol('private first continuous pilot completion proof');
const fields=['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','activityApprovalReceipt','issuedRealMs','expiresRealMs'];
const pinFields=['verified','verifiedFormalDatabase',...fields];
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const strict=(o,ks)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const flags={writes:0,simulationOnly:true,formalPresence:false,rightsAuthority:false,authorizesNewApproval:false,actualActivity:null};
const fail=code=>({ok:false,code,...flags});
const brands=new WeakSet();
export const isVerifiedFirstPilotCompletion=value=>brands.has(value);
const query=`SELECT j.job_id jobId,j.scope_digest scopeDigest,j.manifest_json manifestJSON,j.origin_district originDistrict,j.initialization_approval_id initializationApprovalId,
 j.approval_hash approvalHash,j.approved_slots approvedSlots,j.approved_people approvedPeople,j.start_world_ms startWorldMs,j.end_world_ms endWorldMs,j.issued_real_ms issuedRealMs,j.expires_real_ms expiresRealMs,
 a.activity_approval_id activityApprovalId,a.approval_receipt approvalReceipt,a.policy_id policyId,
 s.state_id stateId,s.receipt_id receiptId,s.state_hash stateHash,s.first_ordinal firstOrdinal,s.last_ordinal lastOrdinal,s.sequence sequence,s.cursor_hash cursorHash,s.through_world_ms throughWorldMs,s.status status,s.claim_id claimId,s.due_world_ms dueWorldMs,
 i.initialized_count initializedCount,i.reserved_count reservedCount,i.initialization_approval_hash initialApprovalHash,
 t.tick_hash tickHash,t.active_count activeCount,t.overlay_count overlayCount,t.approved_real_ms approvedRealMs,t.through_world_ms tickThroughWorldMs,t.activity_approval_id tickActivityApprovalId,t.approval_hash tickApprovalHash,
 c.claim_id completingClaimId,o.disposition endingDisposition,o.resulting_hash resultingHash,o.resulting_sequence resultingSequence
 FROM world63_pop_activity_queue_job_v1 j
 JOIN world63_pop_activity_approval_v1 a ON a.activity_approval_id=j.job_id AND a.approval_hash=j.approval_hash AND a.initialization_approval_id=j.initialization_approval_id AND a.origin_district=j.origin_district AND a.start_world_ms=j.start_world_ms AND a.end_world_ms=j.end_world_ms AND a.issued_real_ms=j.issued_real_ms AND a.expires_real_ms=j.expires_real_ms
 JOIN world63_pop_activity_queue_slot_v1 s ON s.job_id=j.job_id
 JOIN world63_pop_initial_simulation_partition_v1 i ON i.state_id=s.state_id AND i.receipt_id=s.receipt_id AND i.state_hash=s.state_hash AND i.initialization_approval_id=j.initialization_approval_id
 JOIN world63_pop_activity_tick_v1 t ON t.state_id=s.state_id AND t.receipt_id=s.receipt_id AND t.state_hash=s.state_hash AND t.sequence=s.sequence AND t.tick_hash=s.cursor_hash
 JOIN world63_pop_activity_queue_claim_v1 c ON c.job_id=j.job_id AND c.state_id=s.state_id AND c.expected_sequence=s.sequence-1 AND c.target_through=t.through_world_ms
 JOIN world63_pop_activity_queue_claim_outcome_v1 o ON o.claim_id=c.claim_id AND o.disposition='durable' AND o.resulting_hash=t.tick_hash AND o.resulting_sequence=t.sequence
 WHERE j.job_id=?1 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_tick_v1 z WHERE z.state_id=s.state_id AND z.sequence>t.sequence)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=j.job_id OR z.activity_approval_id=json_extract(j.manifest_json,'$.priorActivityApprovalId'))
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=j.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=json_extract(j.manifest_json,'$.manifestId'))
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.tranche_id=json_extract(j.manifest_json,'$.appendTrancheId') OR EXISTS(SELECT 1 FROM society_pop_append_tranche_activations x WHERE x.tranche_id=json_extract(j.manifest_json,'$.appendTrancheId') AND x.approval_id=z.approval_id))
 ORDER BY s.first_ordinal LIMIT 4`;
export const firstPilotCompletionSQL=query;
export function createFirstPilotCompletionReader({parseScope,activityApprovalHash}={}){
 return async function read(env,{scopeRaw,originalDeploymentPin}={},authority){
  if(authority!==firstPilotCompletionReadAuthority||!env?.XILE_DB?.prepare||env.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||typeof parseScope!=='function'||typeof activityApprovalHash!=='function'||!Object.isFrozen(originalDeploymentPin)||!strict(originalDeploymentPin,pinFields)||originalDeploymentPin.verified!==true||originalDeploymentPin.verifiedFormalDatabase!==true)return fail('completion-read-unavailable');
  // Historical parser time only reconstructs the original exact approved
  // manifest; it cannot be used by any write owner.
  try{
   const s=await parseScope(scopeRaw,originalDeploymentPin.issuedRealMs);
   if(!s||!H(s.formalDatabaseHash)||!H(s.sourcePlanDigest)||!same(s,originalDeploymentPin,fields)||s.approvedCount!==1536||s.entries.length!==3)return fail('not-original-approved-first-pilot');
   const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
   const a={activityApprovalId:s.jobId,initializationApprovalId:s.initializationApprovalId,approvalReceipt:s.activityApprovalReceipt,policyId:'formal-population-daily-activity-v1',...Object.fromEntries(pins.map(k=>[k,s[k]])),originDistrict:s.originDistrict,firstOrdinal:s.entries[0].firstOrdinal,lastOrdinal:s.entries.at(-1).lastOrdinal,startWorldMs:s.startWorldMs,endWorldMs:s.endWorldMs,issuedRealMs:s.issuedRealMs,expiresRealMs:s.expiresRealMs};
   const ah=await activityApprovalHash(a);
   const r=await env.XILE_DB.prepare(query).bind(s.jobId).all();
   if(!H(ah)||r?.success!==true||r.results?.length!==3)return fail('completion-durable-proof-missing');
   const receipts=new Set(),states=new Set();let initialized=0,active=0,reserved=0;
   for(const [i,x] of r.results.entries()){
    const e=s.entries[i];
    if(!same(x,s,['jobId','scopeDigest','originDistrict','initializationApprovalId','startWorldMs','endWorldMs','issuedRealMs','expiresRealMs'])||x.manifestJSON!==JSON.stringify(s)||x.approvedSlots!==3||x.approvedPeople!==1536||x.approvalHash!==ah||x.tickApprovalHash!==ah||x.activityApprovalId!==s.jobId||x.tickActivityApprovalId!==s.jobId||x.approvalReceipt!==s.activityApprovalReceipt||x.policyId!=='formal-population-daily-activity-v1'||x.status!=='complete'||x.claimId!==null||x.dueWorldMs!==null||x.throughWorldMs!==s.endWorldMs||x.tickThroughWorldMs!==s.endWorldMs||!N(x.sequence,2)||x.sequence!==x.resultingSequence||!H(x.cursorHash)||x.cursorHash!==x.tickHash||x.resultingHash!==x.tickHash||x.endingDisposition!=='durable'||!H(x.completingClaimId)||!N(x.approvedRealMs,s.issuedRealMs)||x.approvedRealMs>=s.expiresRealMs||!same(x,e,['receiptId','firstOrdinal','lastOrdinal'])||x.initialApprovalHash!==e.approvalHash||!H(x.stateId)||receipts.has(x.receiptId)||states.has(x.stateId)||!N(x.initializedCount)||!N(x.reservedCount)||!N(x.activeCount)||!N(x.overlayCount)||x.initializedCount+x.reservedCount!==x.lastOrdinal-x.firstOrdinal+1||x.activeCount+x.overlayCount!==x.lastOrdinal-x.firstOrdinal+1)return fail('completion-receipt-mismatch');
    receipts.add(x.receiptId);states.add(x.stateId);initialized+=x.initializedCount;reserved+=x.reservedCount;active+=x.activeCount;
   }
   const value=Object.freeze({ok:true,code:'verified-first-pilot-durable-completion',...flags,scopeDigest:s.scopeDigest,jobId:s.jobId,originDistrict:s.originDistrict,approvalHash:ah,formalDatabaseHash:s.formalDatabaseHash,sourcePlanDigest:s.sourcePlanDigest,...Object.fromEntries(pins.map(k=>[k,s[k]])),initializationApprovalId:s.initializationApprovalId,priorActivityApprovalId:s.priorActivityApprovalId,completedThroughWorldMs:s.endWorldMs,partitions:3,approvedCount:1536,initialized,reserved,latestCommittedActive:active,privateEntries:Object.freeze(r.results.map(x=>Object.freeze({receiptId:x.receiptId,stateId:x.stateId,stateHash:x.stateHash,firstOrdinal:x.firstOrdinal,lastOrdinal:x.lastOrdinal,sequence:x.sequence,tickHash:x.tickHash,throughWorldMs:x.throughWorldMs})))});
   brands.add(value);return value;
  }catch{return fail('completion-read-failed')}
 };
}
