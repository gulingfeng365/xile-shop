// Source-only owner recovery preflight. No INSERT/UPDATE is executed here.
// The queue token migration + exact runtime must be separately approved and
// installed first. Age alone is never evidence or authority to release a claim.
export const fencedClaimRecoveryAuthority=Symbol('root approved exact compact queue recovery plan');
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=160,N=(x,a=0)=>Number.isSafeInteger(x)&&x>=a;
const flags={productionWrites:0,authorizesActualActivity:false,simulationOnly:true,unknownTransportNeverReplayed:true};
const fail=code=>({ok:false,code,...flags});
const sha=async p=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(p)))),v=>v.toString(16).padStart(2,'0')).join('');
export const queueClaimRecoveryPreflightSQL=`SELECT c.claim_id,c.wave_id,c.job_id,c.state_id,c.receipt_id,c.expected_sequence,c.expected_hash,c.expected_from,c.target_through,c.real_ms,j.scope_digest,j.expires_real_ms,
 s.status,s.claim_id slot_claim_id,s.sequence slot_sequence,s.cursor_hash slot_hash,s.through_world_ms slot_through,t.sequence latest_sequence,t.tick_hash latest_hash,t.through_world_ms latest_through,o.disposition,
 (SELECT count(*) FROM world63_pop_activity_revocation_v1 v WHERE (v.activity_approval_id=j.job_id OR v.activity_approval_id=json_extract(j.manifest_json,'$.priorActivityApprovalId')))+(SELECT count(*) FROM world63_pop_initial_simulation_revocation_v1 v WHERE v.initialization_approval_id=j.initialization_approval_id)+(SELECT count(*) FROM world63_pop_compact_identity_review_v1 r JOIN world63_pop_compact_review_revocation_v1 v ON v.campaign_id=r.campaign_id WHERE r.receipt_id=s.receipt_id)+(SELECT count(*) FROM world63_pop_simulation_admission_v1 r JOIN world63_pop_simulation_admission_revocation_v1 v ON v.approval_id=r.approval_id WHERE r.receipt_id=s.receipt_id)+(SELECT count(*) FROM world63_c38_allocation_revocations v WHERE v.manifest_id=json_extract(j.manifest_json,'$.manifestId'))+(SELECT count(*) FROM society_pop_append_tranche_revocations v WHERE v.tranche_id=json_extract(j.manifest_json,'$.appendTrancheId') OR EXISTS(SELECT 1 FROM society_pop_append_tranche_activations a WHERE a.tranche_id=json_extract(j.manifest_json,'$.appendTrancheId') AND a.approval_id=v.approval_id)) revoked
 FROM world63_pop_activity_queue_claim_v1 c JOIN world63_pop_activity_queue_job_v1 j ON j.job_id=c.job_id
 JOIN world63_pop_activity_queue_slot_v1 s ON s.job_id=c.job_id AND s.state_id=c.state_id AND s.receipt_id=c.receipt_id
 JOIN world63_pop_activity_tick_v1 t ON t.state_id=c.state_id AND t.sequence=(SELECT MAX(sequence) FROM world63_pop_activity_tick_v1 WHERE state_id=c.state_id)
 LEFT JOIN world63_pop_activity_queue_claim_outcome_v1 o ON o.claim_id=c.claim_id WHERE c.claim_id IN (SELECT value FROM json_each(?1)) ORDER BY c.claim_id`;
// This statement is stored as a candidate ONLY, not automatically executed.
// Original BEFORE and AFTER outcome guards perform atomic CAS. Token guard
// prevents an old worker from committing under the next claim identifier.
export const queueClaimRecoveryCommitCandidateSQL=`INSERT INTO world63_pop_activity_queue_claim_outcome_v1(claim_id,disposition,resulting_sequence,resulting_hash,observed_real_ms)
 SELECT c.claim_id,'prewrite-aborted',c.expected_sequence,c.expected_hash,?1 FROM world63_pop_activity_queue_claim_v1 c
 JOIN world63_pop_activity_queue_job_v1 j ON j.job_id=c.job_id
 JOIN world63_pop_activity_queue_slot_v1 s ON s.job_id=c.job_id AND s.state_id=c.state_id
 JOIN world63_pop_activity_tick_v1 t ON t.state_id=c.state_id AND t.sequence=(SELECT MAX(sequence) FROM world63_pop_activity_tick_v1 WHERE state_id=c.state_id)
 WHERE c.claim_id=?2 AND c.job_id=?3 AND j.scope_digest=?4 AND c.expected_sequence=?5 AND c.expected_hash=?6 AND c.expected_from=?7 AND c.target_through=?8
 AND c.real_ms<=?1 AND ?1<j.expires_real_ms AND s.status='claimed' AND s.claim_id=c.claim_id AND s.sequence=c.expected_sequence AND s.cursor_hash=c.expected_hash AND s.through_world_ms=c.expected_from
 AND t.sequence=c.expected_sequence AND t.tick_hash=c.expected_hash AND t.through_world_ms=c.expected_from
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_queue_claim_outcome_v1 z WHERE z.claim_id=c.claim_id)
 AND EXISTS(SELECT 1 FROM sqlite_master z WHERE z.type='trigger' AND z.name='world63_pop_activity_queue_token_guard_v1' AND z.sql=?9)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 v WHERE (v.activity_approval_id=j.job_id OR v.activity_approval_id=json_extract(j.manifest_json,'$.priorActivityApprovalId')))
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 v WHERE v.initialization_approval_id=j.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_identity_review_v1 r JOIN world63_pop_compact_review_revocation_v1 v ON v.campaign_id=r.campaign_id WHERE r.receipt_id=s.receipt_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_v1 r JOIN world63_pop_simulation_admission_revocation_v1 v ON v.approval_id=r.approval_id WHERE r.receipt_id=s.receipt_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations v WHERE v.manifest_id=json_extract(j.manifest_json,'$.manifestId'))
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations v WHERE v.tranche_id=json_extract(j.manifest_json,'$.appendTrancheId') OR EXISTS(SELECT 1 FROM society_pop_append_tranche_activations a WHERE a.tranche_id=json_extract(j.manifest_json,'$.appendTrancheId') AND a.approval_id=v.approval_id))`;
export function createFencedQueueRecoveryPlanner({readRootApprovedScope,verifyExactPhysicalTokenGuard,now=Date.now}={}){
 return async function plan(env,q,authority){
  if(authority!==fencedClaimRecoveryAuthority||typeof readRootApprovedScope!=='function'||typeof verifyExactPhysicalTokenGuard!=='function'||!env?.XILE_DB?.prepare||!q||!Array.isArray(q.claimIds)||q.claimIds.length<1||q.claimIds.length>24||new Set(q.claimIds).size!==q.claimIds.length||!q.claimIds.every(H))return fail('private-exact-recovery-scope-required');
  try{
   const scope=await readRootApprovedScope(env,q);if(scope?.verified!==true||scope.simulationOnly!==true||scope.authorizesActualActivity!==false||!H(scope.originalJobSetDigest)||!K(scope.approvalReceipt)||!N(scope.issuedRealMs)||!N(scope.expiresRealMs,scope.issuedRealMs+1)||now()<scope.issuedRealMs||now()>=scope.expiresRealMs||!Array.isArray(scope.claims)||scope.claims.length!==q.claimIds.length||scope.claims.some(x=>!H(x.claimId)||!K(x.jobId)||!H(x.scopeDigest))||new Set(scope.claims.map(x=>x.claimId)).size!==q.claimIds.length||q.claimIds.some(id=>!scope.claims.some(x=>x.claimId===id)))return fail('root-approved-recovery-not-verified');
   const guard=await verifyExactPhysicalTokenGuard(env);if(guard?.verified!==true||typeof guard.exactStoredTriggerSQL!=='string'||!guard.exactStoredTriggerSQL.includes('NEW.queue_claim_id'))return fail('physical-claim-token-guard-not-verified');
   const r=await env.XILE_DB.prepare(queueClaimRecoveryPreflightSQL).bind(JSON.stringify(q.claimIds)).all();if(r?.success!==true||!Array.isArray(r.results)||r.results.length!==q.claimIds.length)return fail('exact-unresolved-claims-unavailable');
   const entries=[];for(const c of r.results){const p=scope.claims.find(x=>x.claimId===c.claim_id);if(!p||p.jobId!==c.job_id||p.scopeDigest!==c.scope_digest||c.revoked!==0||c.status!=='claimed'||c.slot_claim_id!==c.claim_id||c.disposition!==null||c.slot_sequence!==c.expected_sequence||c.latest_sequence!==c.expected_sequence||c.slot_hash!==c.expected_hash||c.latest_hash!==c.expected_hash||c.slot_through!==c.expected_from||c.latest_through!==c.expected_from||!N(c.real_ms)||now()<c.real_ms||now()>=c.expires_real_ms||scope.expiresRealMs>c.expires_real_ms)return fail('unresolved-claim-is-not-provably-fenced-uncommitted');
    entries.push(Object.freeze({claimId:c.claim_id,jobId:c.job_id,scopeDigest:c.scope_digest,sequence:c.expected_sequence,hash:c.expected_hash,from:c.expected_from,target:c.target_through}));
   }
   const fresh=await readRootApprovedScope(env,q),physical=await verifyExactPhysicalTokenGuard(env);
   if(fresh?.verified!==true||JSON.stringify(fresh)!==JSON.stringify(scope)||physical?.verified!==true||physical.exactStoredTriggerSQL!==guard.exactStoredTriggerSQL||now()>=scope.expiresRealMs)return fail('recovery-scope-or-fence-changed');
   const digest=await sha(['fenced-compact-queue-recovery-v1',scope.originalJobSetDigest,scope.approvalReceipt,scope.issuedRealMs,scope.expiresRealMs,entries,guard.exactStoredTriggerSQL]);
   return Object.freeze({ok:true,code:'source-only-fenced-no-committed-write-plan',count:entries.length,planDigest:digest,privateEntries:Object.freeze(entries),exactStoredTriggerSQL:guard.exactStoredTriggerSQL,...flags});
  }catch{return fail('claim-recovery-plan-unavailable')}
 }
}
