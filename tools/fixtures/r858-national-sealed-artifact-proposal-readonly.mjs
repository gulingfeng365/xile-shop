// No production writes. Replace APPROVAL_INPUT=null only with root-selected approved receipt and lease parameters; do not commit private artifact.
export default async()=>{const APPROVAL_INPUT=null;const MOD_P=(()=>{
// Internal read-only completion proof for exactly the first approved 1536.
// Uses the original queue's durable slot/tick/claim-outcome, never an HTTP
// success string or expired scope as a new approval.
const firstPilotCompletionReadAuthority=Symbol('private first continuous pilot completion proof');
const fields=['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','activityApprovalReceipt','issuedRealMs','expiresRealMs'];
const pinFields=['verified','verifiedFormalDatabase',...fields];
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const strict=(o,ks)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const flags={writes:0,simulationOnly:true,formalPresence:false,rightsAuthority:false,authorizesNewApproval:false,actualActivity:null};
const fail=code=>({ok:false,code,...flags});
const brands=new WeakSet();
const isVerifiedFirstPilotCompletion=value=>brands.has(value);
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
const firstPilotCompletionSQL=query;
function createFirstPilotCompletionReader({parseScope,activityApprovalHash}={}){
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

return {firstPilotCompletionReadAuthority,createFirstPilotCompletionReader,isVerifiedFirstPilotCompletion,firstPilotCompletionSQL};})();
const MOD_F=(()=>{
// Internal, read-only first-continuation preflight for #1021. Does not issue an
// approval, install a queue, create identities, or turn a planned activity into
// formal presence. Exact original owner re-verification is still required at
// registration. Only select the existing first two-hour compact receipts.
const frozenContinuationPreflightAuthority=Symbol('internal compact continuation preflight');
const frozenContinuationMaxPartitions=24;
const frozenContinuationStepMs=7200000;
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const H=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const N=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const K=v=>typeof v==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(v);
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const oldWriters=['WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE','WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE','WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE'];
const safeFlags={writes:0,simulationOnly:true,formalPresence:false,rightsAuthority:false,authorizesQueueRegistration:false,authorizesMovement:false,authorizesAttendance:false,authorizesEmployment:false,authorizesPayment:false,actualActivity:null,requiresOriginalOwnerVerification:true,requiresFreshApproval:true};
const fail=code=>({ok:false,code,...safeFlags});
const frozenContinuationSQL=`WITH epoch AS (
 SELECT request_id epochId,world_ms epochAt FROM society_receipts
 WHERE actor='' AND command='initial-national-world' AND delta=0 AND
 ((request_id='national-initial-world.formal.v2' AND version=2) OR
  (request_id='national-initial-world.formal.v1' AND version=1))
 ORDER BY version DESC LIMIT 1
), head AS (
 SELECT w.version worldVersion,json_extract(w.body,'$.now') processedWorldMs,e.*
 FROM society_world w CROSS JOIN epoch e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2
)
SELECT r.epoch_id epochId,r.epoch_at epochAt,r.manifest_id manifestId,r.source_identity_root sourceIdentityRoot,
 r.allocation_hash allocationHash,r.base_range_plan_hash baseRangePlanHash,r.append_tranche_id appendTrancheId,
 r.origin_district originDistrict,r.first_ordinal firstOrdinal,r.last_ordinal lastOrdinal,
 i.receipt_id receiptId,i.state_id stateId,i.state_hash stateHash,
 i.initialization_approval_id initializationApprovalId,i.initialization_approval_hash approvalHash,
 i.initialization_world_ms initializationWorldMs,i.initialized_count initializedCount,i.reserved_count reservedCount,
 t.tick_hash priorTickHash,t.sequence priorSequence,t.activity_approval_id priorActivityApprovalId,
 t.through_world_ms throughWorldMs,t.active_count activeCount,t.overlay_count overlayCount,h.worldVersion,h.processedWorldMs,
 a.expires_real_ms priorExpiresRealMs
FROM head h JOIN world63_pop_compact_identity_review_v1 r ON r.epoch_id=h.epochId AND r.epoch_at=h.epochAt
JOIN world63_pop_simulation_admission_v1 ad ON ad.receipt_id=r.receipt_id
JOIN world63_pop_simulation_admission_approval_v1 aa ON aa.approval_id=ad.approval_id AND aa.approval_hash=ad.approval_hash AND aa.origin_district=r.origin_district AND aa.campaign_id=r.campaign_id AND aa.campaign_hash=r.campaign_hash
JOIN world63_pop_initial_simulation_partition_v1 i ON i.receipt_id=r.receipt_id
JOIN world63_pop_initial_simulation_approval_v1 ia ON ia.initialization_approval_id=i.initialization_approval_id AND ia.receipt_id=i.receipt_id AND ia.approval_hash=i.initialization_approval_hash
JOIN world63_pop_activity_tick_v1 t ON t.state_id=i.state_id AND t.receipt_id=i.receipt_id AND t.state_hash=i.state_hash AND t.sequence=1
JOIN world63_pop_activity_approval_v1 a ON a.activity_approval_id=t.activity_approval_id AND a.approval_hash=t.approval_hash AND a.initialization_approval_id=i.initialization_approval_id
 AND a.epoch_id=r.epoch_id AND a.epoch_at=r.epoch_at AND a.manifest_id=r.manifest_id AND a.source_identity_root=r.source_identity_root AND a.allocation_hash=r.allocation_hash AND a.base_range_plan_hash=r.base_range_plan_hash AND a.append_tranche_id=r.append_tranche_id
 AND a.origin_district=r.origin_district AND a.first_ordinal<=r.first_ordinal AND a.last_ordinal>=r.last_ordinal
JOIN world63_c38_allocation_manifest m ON m.manifest_id=r.manifest_id AND m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND m.allocation_hash=r.allocation_hash AND m.range_plan_hash=r.base_range_plan_hash
JOIN society_pop_append_tranche_scope v ON v.tranche_id=r.append_tranche_id AND v.epoch_id=r.epoch_id AND v.epoch_at=r.epoch_at AND v.c38_manifest_id=r.manifest_id
JOIN society_pop_append_tranche_activations x ON x.tranche_id=v.tranche_id AND x.epoch_id=v.epoch_id AND x.epoch_at=v.epoch_at
WHERE r.origin_district=?1 AND r.first_ordinal>?2
 AND t.through_world_ms=i.initialization_world_ms+7200000 AND t.through_world_ms<h.processedWorldMs
 AND t.world_version<=h.worldVersion AND t.processed_world_ms<=h.processedWorldMs
 AND t.from_world_ms=i.initialization_world_ms AND t.from_world_ms>=a.start_world_ms AND t.through_world_ms<=a.end_world_ms
 AND a.issued_real_ms<=t.approved_real_ms AND t.approved_real_ms<a.expires_real_ms
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_tick_v1 z WHERE z.state_id=t.state_id AND z.sequence>1)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=ad.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=i.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=t.activity_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=r.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.tranche_id=v.tranche_id OR z.approval_id=x.approval_id)
ORDER BY r.first_ordinal LIMIT ?3`;
const flags=(r,request)=>K(r?.epochId)&&N(r.epochAt,1)&&pins.slice(2).every(k=>H(r[k]))&&
 r.originDistrict===request.originDistrict&&N(r.firstOrdinal,request.afterOrdinal+1)&&N(r.lastOrdinal,r.firstOrdinal)&&r.lastOrdinal-r.firstOrdinal<512&&
 [r.receiptId,r.stateId,r.stateHash,r.approvalHash,r.priorTickHash].every(H)&&[r.initializationApprovalId,r.priorActivityApprovalId].every(K)&&r.initializationApprovalId!==r.priorActivityApprovalId&&
 N(r.initializationWorldMs,r.epochAt)&&r.priorSequence===1&&r.throughWorldMs===r.initializationWorldMs+frozenContinuationStepMs&&
 N(r.worldVersion,1)&&N(r.processedWorldMs,r.throughWorldMs+1)&&N(r.priorExpiresRealMs)&&N(r.initializedCount)&&N(r.reservedCount)&&
 r.initializedCount+r.reservedCount===r.lastOrdinal-r.firstOrdinal+1&&N(r.activeCount)&&N(r.overlayCount)&&r.activeCount+r.overlayCount===r.lastOrdinal-r.firstOrdinal+1;
function planFrozenContinuationRows(rows,request){
 if(!request||!K(request.originDistrict)||!N(request.afterOrdinal)||!N(request.limit,1)||request.limit>frozenContinuationMaxPartitions||!N(request.realMs))return fail('invalid-request');
 if(!Array.isArray(rows)||rows.length>request.limit+1||!rows.every(r=>flags(r,request)))return fail('invalid-owner-rows');
 if(!rows.length)return {...fail('no-verified-first-head'),nextAfterOrdinal:null};
 const first=rows[0];let last=request.afterOrdinal;const receipts=new Set(),states=new Set();
 for(const r of rows){
  if(!same(r,first,[...pins,'originDistrict','worldVersion','processedWorldMs','initializationApprovalId','priorActivityApprovalId','priorExpiresRealMs'])||r.firstOrdinal<=last||receipts.has(r.receiptId)||states.has(r.stateId))return fail('ambiguous-predecessor-scope');
  last=r.lastOrdinal;receipts.add(r.receiptId);states.add(r.stateId);
 }
 const selected=rows.slice(0,request.limit);const starts=selected.map(r=>r.throughWorldMs);
 const end=Math.min(first.processedWorldMs,Math.min(...starts)+frozenContinuationStepMs);
 // First registration cannot mix out-of-window predecessors. Fail instead of
 // silently jumping across an existing head or widening an approval.
 if(end<=Math.max(...starts))return fail('partition-heads-need-separate-window');
 const entries=selected.map(({receiptId,approvalHash,firstOrdinal,lastOrdinal})=>({receiptId,approvalHash,firstOrdinal,lastOrdinal}));
 const expectedHeads=selected.map(({stateId,stateHash,priorTickHash,priorSequence,throughWorldMs})=>({stateId,stateHash,priorTickHash,priorSequence,throughWorldMs}));
 return {ok:true,code:'first-continuation-unsigned-preview',...safeFlags,originDistrict:first.originDistrict,
  ...Object.fromEntries(pins.map(k=>[k,first[k]])),worldVersion:first.worldVersion,processedWorldMs:first.processedWorldMs,
  initializationApprovalId:first.initializationApprovalId,priorActivityApprovalId:first.priorActivityApprovalId,priorApprovalExpired:request.realMs>=first.priorExpiresRealMs,
  startWorldMs:Math.min(...starts),endWorldMs:end,approvedCount:entries.reduce((sum,x)=>sum+x.lastOrdinal-x.firstOrdinal+1,0),
  initialized: selected.reduce((sum,x)=>sum+x.initializedCount,0),lastCommittedActivityActors:selected.reduce((sum,x)=>sum+x.activeCount,0),
  remainingGameMs:Math.max(...starts.map(x=>first.processedWorldMs-x)),minimumRemainingTicks:Math.ceil(Math.max(...starts.map(x=>first.processedWorldMs-x))/frozenContinuationStepMs),
  entries,expectedHeads,nextAfterOrdinal:rows.length>request.limit?selected.at(-1).lastOrdinal:null};
}
async function readFrozenContinuationPreflight(env,{originDistrict,afterOrdinal=0,limit=3}={},authority,{now=Date.now}={}){
 if(authority!==frozenContinuationPreflightAuthority||env?.SOCIETY!=='enabled'||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||!env?.XILE_DB?.prepare||oldWriters.some(k=>!!env[k]&&env[k]!=='disabled'))return fail('preflight-authority-unavailable');
 try{
  const request={originDistrict,afterOrdinal,limit,realMs:now()};
  if(!K(originDistrict)||!N(afterOrdinal)||!N(limit,1)||limit>frozenContinuationMaxPartitions||!N(request.realMs))return fail('invalid-request');
  const result=await env.XILE_DB.prepare(frozenContinuationSQL).bind(originDistrict,afterOrdinal,limit+1).all();
  if(result?.success!==true)return fail('owner-read-unconfirmed');
  if(oldWriters.some(k=>!!env[k]&&env[k]!=='disabled'))return fail('writer-scope-changed');
  return planFrozenContinuationRows(result.results,request);
 }catch{return fail('owner-read-unavailable')}
}

return {frozenContinuationSQL,planFrozenContinuationRows};})();
const MOD_N=(()=>{const {frozenContinuationSQL,planFrozenContinuationRows}=MOD_F;
// Internal READ-ONLY nationwide work list. Never grants approval or registers
// a queue; first pilot must pass actual owner verification before expansion.

const firstContinuousNationalPlanAuthority=Symbol('private initial continuous district plan');
const oldWriters=['WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE','WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE','WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE'];
const anchor='WHERE r.origin_district=?1 AND r.first_ordinal>?2',tail='ORDER BY r.first_ordinal LIMIT ?3';
if(frozenContinuationSQL.split(anchor).length!==2||frozenContinuationSQL.split(tail).length!==2)throw Error('canonical district query changed');
const firstContinuousNationalSQL=frozenContinuationSQL.replace(anchor,'WHERE r.first_ordinal>?1').replace(tail,'ORDER BY r.first_ordinal LIMIT ?2');
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const flags={writes:0,simulationOnly:true,actualActivity:null,rightsAuthority:false,authorizesMigration:false,authorizesRegistration:false,authorizesNewApproval:false,requiresFirstPilotActualAcceptance:true};
const fail=code=>({ok:false,code,...flags});
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
async function makeNationwideFirstContinuationPlan(rows,{realMs,throughWorldMs,maxPartitions=24}={}){
 if(!Array.isArray(rows)||rows.length!==1322||!N(realMs)||!N(throughWorldMs,1)||!N(maxPartitions,1)||maxPartitions>24)return fail('not-exact-frozen-600k');
 const first=rows[0],receipts=new Set(),states=new Set(),by=new Map();
 if(!N(first?.processedWorldMs,throughWorldMs)||throughWorldMs<=first?.throughWorldMs)return fail('clock-bound-invalid');
 let last=0,total=0,initialized=0,reserved=0;
 for(const row of rows){
  if(!same(row,first,[...pins,'worldVersion','processedWorldMs','initializationApprovalId','priorActivityApprovalId','priorExpiresRealMs'])||!N(row.firstOrdinal,last+1)||!N(row.lastOrdinal,row.firstOrdinal)||row.lastOrdinal-row.firstOrdinal>=512||!H(row.receiptId)||!H(row.stateId)||receipts.has(row.receiptId)||states.has(row.stateId)||row.throughWorldMs>=throughWorldMs)return fail('ambiguous-national-range-or-head');
  receipts.add(row.receiptId);states.add(row.stateId);last=row.lastOrdinal;total+=row.lastOrdinal-row.firstOrdinal+1;initialized+=row.initializedCount;reserved+=row.reservedCount;
  const a=by.get(row.originDistrict)??[];a.push(row);by.set(row.originDistrict,a);
 }
 if(by.size!==296||total!==600000||initialized+reserved!==600000)return fail('national-count-mismatch');
 const jobs=[];let plannedClaims=0,plannedWaves=0;
 for(const [originDistrict,rs] of [...by].sort(([a],[b])=>a.localeCompare(b))){
  for(let i=0;i<rs.length;i+=maxPartitions){
   const selected=rs.slice(i,i+maxPartitions),p=planFrozenContinuationRows(selected,{originDistrict,afterOrdinal:selected[0].firstOrdinal-1,limit:maxPartitions,realMs});
   if(!p.ok||p.nextAfterOrdinal!==null||p.entries.length!==selected.length)return fail('district-preview-invalid');
   const steps=selected.map(r=>Math.ceil((throughWorldMs-r.throughWorldMs)/7200000)),claims=steps.reduce((a,b)=>a+b,0),waves=Math.ceil(selected.length/3)*Math.max(...steps);
   const record={originDistrict,chunk:i/maxPartitions,approvedCount:p.approvedCount,entryCount:p.entries.length,startWorldMs:p.startWorldMs,endWorldMs:throughWorldMs,entries:p.entries,expectedHeads:p.expectedHeads,plannedClaims:claims,plannedWavesUpper:waves};
   // Stable scope proposal fingerprint; not the final approved #1021 scopeDigest.
   record.planDigest=await sha([record.originDistrict,record.chunk,record.startWorldMs,record.endWorldMs,record.entries,record.expectedHeads]);
   jobs.push(record);plannedClaims+=claims;plannedWaves+=waves;
  }
 }
 if(jobs.reduce((n,j)=>n+j.approvedCount,0)!==600000||new Set(jobs.map(j=>j.planDigest)).size!==jobs.length)return fail('job-plan-nonconserving');
 const manifestDigest=await sha(['frozen-first-continuation-plan-v1',...pins.map(k=>first[k]),first.worldVersion,first.processedWorldMs,throughWorldMs,maxPartitions,jobs.map(x=>x.planDigest)]);
 return {ok:true,code:'unsigned-first-continuation-national-plan',...flags,manifestDigest,worldVersion:first.worldVersion,processedWorldMs:first.processedWorldMs,throughWorldMs,partitions:1322,districts:296,approvedCount:600000,initialized,reserved,jobCount:jobs.length,plannedClaims,plannedWavesUpper:plannedWaves,requiresRevalidationAfterPilot:true,actualJobsRegistered:0,privateJobs:jobs};
}
async function readNationwideFirstContinuationPlan(env,{throughWorldMs,maxPartitions=24}={},authority,{now=Date.now}={}){
 if(authority!==firstContinuousNationalPlanAuthority||!env?.XILE_DB?.prepare||env.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||oldWriters.some(k=>!!env[k]&&env[k]!=='disabled'))return fail('national-read-unavailable');
 try{const q=await env.XILE_DB.prepare(firstContinuousNationalSQL).bind(0,1323).all();if(q?.success!==true||oldWriters.some(k=>!!env[k]&&env[k]!=='disabled'))return fail('national-read-unconfirmed');
 return makeNationwideFirstContinuationPlan(q.results,{realMs:now(),throughWorldMs,maxPartitions});
 }catch{return fail('national-read-unavailable')}
}

return {firstContinuousNationalSQL};})();
const MOD_R=(()=>{const {isVerifiedFirstPilotCompletion}=MOD_P,{firstContinuousNationalSQL}=MOD_N,{planFrozenContinuationRows}=MOD_F;
// Expansion planning after a real completed first pilot. This does not
// register a job or turn a plan into an approval or formal activity.



const remainingContinuousPlanAuthority=Symbol('private verified post-pilot national plan');
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const oldWriters=['WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE','WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE','WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE'];
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const flags={writes:0,simulationOnly:true,rightsAuthority:false,authorizesRegistration:false,authorizesNewApproval:false,actualActivity:null,requiresSeparatelyVerifiedNationalApproval:true};
const fail=code=>({ok:false,code,...flags});
const actualReadPlans=new WeakSet();
const isActualVerifiedRemainingPlan=value=>actualReadPlans.has(value);
async function planRemainingFirstContinuation(rows,pilot,{realMs,maxPartitions=24}={}){
 if(!isVerifiedFirstPilotCompletion(pilot)||pilot.approvedCount!==1536||pilot.partitions!==3||!Array.isArray(pilot.privateEntries)||pilot.privateEntries.length!==3||!N(realMs)||!N(maxPartitions,1)||maxPartitions>24)return fail('first-pilot-proof-required');
 if(!Array.isArray(rows)||rows.length!==1319)return fail('not-exact-remaining-1319');
 const first=rows[0],target=pilot.completedThroughWorldMs;
 if(!N(first?.processedWorldMs,target)||target<=first.throughWorldMs)return fail('target-not-current-or-behind');
 const coveredReceipts=new Set(pilot.privateEntries.map(x=>x.receiptId)),coveredStates=new Set(pilot.privateEntries.map(x=>x.stateId));
 const spans=pilot.privateEntries.map(x=>[x.firstOrdinal,x.lastOrdinal]),by=new Map();let initialized=0,reserved=0,remaining=0,last=0;
 for(const r of rows){
  if(!same(r,pilot,[...pins,'initializationApprovalId','priorActivityApprovalId'])||!same(r,first,['worldVersion','processedWorldMs','priorExpiresRealMs'])||!H(r.receiptId)||!H(r.stateId)||coveredReceipts.has(r.receiptId)||coveredStates.has(r.stateId)||!N(r.firstOrdinal,last+1)||!N(r.lastOrdinal,r.firstOrdinal)||r.lastOrdinal-r.firstOrdinal>=512||r.throughWorldMs>=target)return fail('remaining-range-or-head-conflict');
  if(spans.some(([a,b])=>r.firstOrdinal<=b&&r.lastOrdinal>=a))return fail('pilot-overlap');
  coveredReceipts.add(r.receiptId);coveredStates.add(r.stateId);last=r.lastOrdinal;remaining+=r.lastOrdinal-r.firstOrdinal+1;initialized+=r.initializedCount;reserved+=r.reservedCount;
  const a=by.get(r.originDistrict)??[];a.push(r);by.set(r.originDistrict,a);
 }
 if(coveredReceipts.size!==1322||coveredStates.size!==1322||remaining!==598464||remaining+pilot.approvedCount!==600000||initialized+reserved!==remaining||initialized+pilot.initialized+reserved+pilot.reserved!==600000)return fail('national-pilot-remainder-conservation-failed');
 const jobs=[];let plannedClaims=0,plannedWaves=0;
 for(const [originDistrict,rs] of [...by].sort(([a],[b])=>a<b?-1:a>b?1:0)){
  for(let i=0;i<rs.length;i+=maxPartitions){
   const selected=rs.slice(i,i+maxPartitions),p=planFrozenContinuationRows(selected,{originDistrict,afterOrdinal:selected[0].firstOrdinal-1,limit:maxPartitions,realMs});if(!p.ok||p.entries.length!==selected.length)return fail('remaining-district-preview-invalid');
   const steps=selected.map(r=>Math.ceil((target-r.throughWorldMs)/7200000)),claims=steps.reduce((a,b)=>a+b,0),waves=Math.ceil(selected.length/3)*Math.max(...steps);
   const record={originDistrict,chunk:i/maxPartitions,approvedCount:p.approvedCount,entryCount:p.entries.length,startWorldMs:p.startWorldMs,endWorldMs:target,entries:p.entries,expectedHeads:p.expectedHeads,plannedClaims:claims,plannedWavesUpper:waves};
   record.planDigest=await sha([record.originDistrict,record.chunk,record.startWorldMs,record.endWorldMs,record.entries,record.expectedHeads]);jobs.push(record);plannedClaims+=claims;plannedWaves+=waves;
  }
 }
 if(jobs.reduce((n,j)=>n+j.approvedCount,0)!==remaining||new Set(jobs.map(j=>j.planDigest)).size!==jobs.length)return fail('remaining-job-count-invalid');
 const manifestDigest=await sha(['post-pilot-frozen-continuation-plan-v1',pilot.scopeDigest,pilot.privateEntries.map(x=>[x.receiptId,x.sequence,x.tickHash]),...pins.map(k=>first[k]),first.worldVersion,first.processedWorldMs,target,maxPartitions,jobs.map(j=>j.planDigest)]);
 return {ok:true,code:'unsigned-remainder-after-verified-pilot',...flags,manifestDigest,formalDatabaseHash:pilot.formalDatabaseHash,sourcePlanDigest:pilot.sourcePlanDigest,initializationApprovalId:pilot.initializationApprovalId,priorActivityApprovalId:pilot.priorActivityApprovalId,pilotScopeDigest:pilot.scopeDigest,...Object.fromEntries(pins.map(k=>[k,pilot[k]])),completedPilotPeople:1536,remainingPeople:remaining,totalApprovedPeople:600000,completedPilotPartitions:3,remainingPartitions:1319,remainingDistricts:by.size,targetWorldMs:target,observedWorldVersion:first.worldVersion,observedProcessedWorldMs:first.processedWorldMs,jobCount:jobs.length,plannedClaims,plannedWavesUpper:plannedWaves,privateJobs:jobs};
}
async function readRemainingFirstContinuationPlan(env,pilot,{maxPartitions=24}={},authority,{now=Date.now}={}){
 if(authority!==remainingContinuousPlanAuthority||!isVerifiedFirstPilotCompletion(pilot)||!env?.XILE_DB?.prepare||env.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||oldWriters.some(k=>!!env[k]&&env[k]!=='disabled'))return fail('remaining-read-unavailable');
 try{const a=await env.XILE_DB.prepare(firstContinuousNationalSQL).bind(0,1323).all();if(a?.success!==true||oldWriters.some(k=>!!env[k]&&env[k]!=='disabled'))return fail('remaining-read-unconfirmed');const result=await planRemainingFirstContinuation(a.results,pilot,{realMs:now(),maxPartitions});if(result.ok){for(const j of result.privateJobs){j.entries.forEach(Object.freeze);j.expectedHeads.forEach(Object.freeze);Object.freeze(j.entries);Object.freeze(j.expectedHeads);Object.freeze(j)}Object.freeze(result.privateJobs);Object.freeze(result);actualReadPlans.add(result)}return result}catch{return fail('remaining-read-failed')}
}

return {readRemainingFirstContinuationPlan,remainingContinuousPlanAuthority};})();
const p='/accounts/'+accountId+'/workers/scripts/xile-world63-official',v=await cloudflare.request({method:'GET',path:p+'/content/v2'}),s=typeof v==='string'?v:new TextDecoder().decode(v),b=s.slice(0,s.indexOf('\r\n')),parts=s.split(b).filter(p=>/name="[^"]+"/.test(p)).map(p=>{const at=p.indexOf('\r\n\r\n');return {name:p.slice(0,at).match(/name="([^"]+)"/)[1],code:p.slice(at+4,-2)}}),m=parts.find(x=>x.name==='worker.js');
const pin=Object.freeze(JSON.parse(m.code.match(/const XileFormalFirstContinuousDeploymentPin=Object\.freeze\((\{[^;]+?\})\)/)[1]));
const settings=await cloudflare.request({method:'GET',path:p+'/settings'}),raw=settings.result.bindings.find(x=>x.name==='WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE').text,id=settings.result.bindings.find(x=>x.name==='XILE_DB').id;
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const fields=["mode","jobId","priorActivityApprovalId","initializationJobId","initializationApprovalId","formalDatabaseHash","sourcePlanDigest","migrationApprovalReceipt","activityApprovalReceipt","originDistrict","startWorldMs","endWorldMs","issuedRealMs","expiresRealMs","maxClaimsHour","approvedCount","epochId","epochAt","manifestId","sourceIdentityRoot","allocationHash","baseRangePlanHash","appendTrancheId","entries","scopeDigest"],entryKeys=['receiptId','approvalHash','firstOrdinal','lastOrdinal'];
const digest=x=>sha([x.mode,...fields.filter(k=>!['mode','entries','scopeDigest'].includes(k)).map(k=>x[k]),x.entries.map(e=>entryKeys.map(k=>e[k]))]);
const parse=async(s,now)=>{const x=JSON.parse(s);if(x.mode!=='formal-pop-activity-incremental-queue-v1'||Object.keys(x).length!==fields.length||!fields.every(k=>Object.hasOwn(x,k))||x.issuedRealMs>now||x.expiresRealMs<=now||x.scopeDigest!==await digest(x))return null;return x};
const keys=['activityApprovalId','initializationApprovalId','approvalReceipt','policyId','epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId','originDistrict','firstOrdinal','lastOrdinal','startWorldMs','endWorldMs','issuedRealMs','expiresRealMs'];
const hashes=a=>sha(['formal-population-daily-activity-v1',...keys.map(k=>a[k])]);let reads=[];
const e={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB:{prepare(sql){return {bind(...params){return {async all(){if(!/^\s*(SELECT|WITH)\b/.test(sql))throw Error('read only');const x=(await cloudflare.request({method:'POST',path:'/accounts/'+accountId+'/d1/database/'+id+'/query',body:{sql,params}})).result[0];reads.push({rows:x.results.length,read:x.meta?.rows_read});return x}}}}}}};
// All authority here is read only. The root must compile/verify actual new approval separately.
const pilot=await MOD_P.createFirstPilotCompletionReader({parseScope:parse,activityApprovalHash:hashes})(e,{scopeRaw:raw,originalDeploymentPin:pin},MOD_P.firstPilotCompletionReadAuthority);if(!pilot.ok)return {pilot,reads};
const plan=await MOD_R.readRemainingFirstContinuationPlan(e,pilot,{maxPartitions:24},MOD_R.remainingContinuousPlanAuthority);if(!plan.ok)return {pilot:{ok:pilot.ok,code:pilot.code,approvedCount:pilot.approvedCount,completedThroughWorldMs:pilot.completedThroughWorldMs},plan,reads};
const proof={pilot:{ok:pilot.ok,code:pilot.code,approvedCount:pilot.approvedCount,completedThroughWorldMs:pilot.completedThroughWorldMs},plan:{...plan,privateJobs:undefined},reads};
if(APPROVAL_INPUT===null)return proof;
const a=APPROVAL_INPUT,K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0;
if(!K(a.activityApprovalReceipt)||!K(a.historicalApprovalReceipt)||a.activityApprovalReceipt===a.historicalApprovalReceipt||!N(a.issuedRealMs)||!N(a.expiresRealMs)||a.expiresRealMs<=a.issuedRealMs||a.expiresRealMs-a.issuedRealMs>21600000||a.issuedRealMs>Date.now()||a.expiresRealMs<=Date.now()||!N(a.clockRevision))throw Error('explicit authorization input invalid');
const first=JSON.parse(raw),rootFields=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'],common=Object.fromEntries(rootFields.map(k=>[k,plan[k]])),items=[];
if(new Set([first.migrationApprovalReceipt,a.activityApprovalReceipt,a.historicalApprovalReceipt]).size!==3)throw Error('separate approvals required');
for(const [i,j] of plan.privateJobs.entries()){
 const jobId='owner-c38-national-cont-'+plan.manifestDigest.slice(0,16)+'-'+String(i).padStart(4,'0'),q={mode:'formal-pop-activity-incremental-queue-v1',jobId,priorActivityApprovalId:plan.priorActivityApprovalId,initializationJobId:plan.initializationApprovalId,initializationApprovalId:plan.initializationApprovalId,formalDatabaseHash:plan.formalDatabaseHash,sourcePlanDigest:plan.sourcePlanDigest,migrationApprovalReceipt:first.migrationApprovalReceipt,activityApprovalReceipt:a.activityApprovalReceipt,originDistrict:j.originDistrict,startWorldMs:j.startWorldMs,endWorldMs:j.endWorldMs,issuedRealMs:a.issuedRealMs,expiresRealMs:a.expiresRealMs,maxClaimsHour:240,approvedCount:j.approvedCount,...common,entries:j.entries};q.scopeDigest=await digest(q);if(!await parse(JSON.stringify(q),a.issuedRealMs))throw Error('scope digest or shape');items.push({planDigest:j.planDigest,scopeRaw:JSON.stringify(q)});
}
const mode='approved-national-historical-model-jobset-v1',jobSetDigest=await sha([mode,plan.manifestDigest,pilot.scopeDigest,items.map(x=>[x.planDigest,x.scopeRaw])]);
const proposedPin={mode,verified:false,verifiedFormalDatabase:true,simulationOnly:true,authorizesActualActivity:false,planDigest:plan.manifestDigest,jobSetDigest,pilotScopeDigest:pilot.scopeDigest,formalDatabaseHash:plan.formalDatabaseHash,sourcePlanDigest:plan.sourcePlanDigest,...common,worldVersion:plan.observedWorldVersion,processedWorldMs:plan.observedProcessedWorldMs,committedCutoff:plan.targetWorldMs,clockRevision:a.clockRevision,totalApprovedCount:600000,remainingCount:598464,migrationApprovalReceipt:first.migrationApprovalReceipt,activityApprovalReceipt:a.activityApprovalReceipt,historicalApprovalReceipt:a.historicalApprovalReceipt,issuedRealMs:a.issuedRealMs,expiresRealMs:a.expiresRealMs};
const artifact='// Private activation artifact, generated from independently read approved potential scope; default not verified.\nexport const nationalPin=Object.freeze('+JSON.stringify(proposedPin)+');\nexport const nationalItems=Object.freeze('+JSON.stringify(items)+'.map(Object.freeze));\nexport const firstScopeRaw='+JSON.stringify(raw)+';\nexport const firstDeploymentPin=Object.freeze('+JSON.stringify(pin)+');\n';
return {...proof,artifactBytes:new TextEncoder().encode(artifact).length,jobSetDigest,scopeCount:items.length,leaseMaxMs:21600000,verified:false,artifact:a.includePrivateArtifact===true?artifact:undefined};};
