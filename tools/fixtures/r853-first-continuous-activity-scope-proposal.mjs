// Root-only read-only unsigned prospective first3 scope builder. Caller must
// replace approvalInput with the exact user's separately approved receipts,
// window and unique job id. Does not sign, deploy, insert or authorize.
export default async()=>{
const approvalInput=null;
if(!approvalInput)throw Error('root must supply exact separately approved first scope input');
const w=approvalInput,now=Date.now(),K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x),N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
if(!['jobId','migrationApprovalReceipt','activityApprovalReceipt'].every(k=>K(w[k]))||w.migrationApprovalReceipt===w.activityApprovalReceipt||!N(w.issuedRealMs)||!N(w.expiresRealMs,w.issuedRealMs+1)||w.expiresRealMs-w.issuedRealMs>21600000||now<w.issuedRealMs||now>=w.expiresRealMs||!N(w.approvedThroughWorldMs,1)||!N(w.maxClaimsHour,3)||w.maxClaimsHour>240)throw Error('exact approval metadata, prospective clock window or budget invalid');
const p='/accounts/'+accountId+'/workers/scripts/xile-world63-official';const old=(await cloudflare.request({method:'GET',path:p+'/versions/ffbbbe03-2db4-4bce-b1d8-7abb3d5199e1'})).result.resources.bindings;const cur=(await cloudflare.request({method:'GET',path:p+'/settings'})).result.bindings;
const oldDb=old.find(b=>b.name==='XILE_DB'),curDb=cur.find(b=>b.name==='XILE_DB');if(oldDb.id!==curDb.id)throw Error('physical DB changed');
const historical=JSON.parse(old.find(b=>b.name==='WORLD63_POP_INITIAL_SIMULATION_SCOPE').text);
const run=async(sql,params=[])=>{if(!/^\s*(?:SELECT|WITH)\b/i.test(sql))throw Error('non-read query');const q=await cloudflare.request({method:'POST',path:'/accounts/'+accountId+'/d1/database/'+curDb.id+'/query',body:{sql,params}});return q.result[0]};
const job=(await run('SELECT * FROM world63_pop_initial_simulation_job_v1 WHERE job_id=?',[historical.jobId])).results[0],manifest=JSON.parse(job.manifest_json);
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
const shared=['mode','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs','epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId','approvedCount','scopeDigest'];
const unresolved=(await run("SELECT COUNT(*) n FROM world63_pop_initial_simulation_wave_v1 w LEFT JOIN world63_pop_initial_simulation_wave_outcome_v1 o ON o.wave_id=w.wave_id WHERE w.job_id=? AND (o.wave_id IS NULL OR o.state='blocked')",[historical.jobId])).results[0].n;
const revoked=(await run("SELECT COUNT(*) n FROM world63_pop_initial_simulation_revocation_v1 WHERE initialization_approval_id=?",[historical.jobId])).results[0].n;
if(!shared.every(k=>historical[k]===manifest[k])||job.scope_digest!==historical.scopeDigest||historical.scopeDigest!=='d6bb1862066e316fdc5f864fab25b5264c733738b3bd0970bef064154de42d2f'||await sha(job.manifest_json)!=='334105f4b31f5d82142eabadb74ba483bbd57afb43651d4a8f93a0036dc810a6'||await sha(curDb.id)!==historical.formalDatabaseHash||job.created_real_ms<historical.issuedRealMs||job.created_real_ms>=historical.expiresRealMs||unresolved||revoked||job.approved_count!==600000)throw Error('historical initializer proof mismatch');
const historicalInitializationPin={verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,historical[k]]))};
const P=(()=>{// Internal, read-only first-continuation preflight for #1021. Does not issue an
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
const rr=await run(P.frozenContinuationSQL,['YD-QL-02-D01',0,4]),preview=P.planFrozenContinuationRows(rr.results,{originDistrict:'YD-QL-02-D01',afterOrdinal:0,limit:3,realMs:now});
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
if(!preview.ok||preview.approvedCount!==1536||preview.entries.length!==3||preview.initialized!==1536||preview.initializationApprovalId!==historical.jobId||!pins.every(k=>preview[k]===historical[k])||w.approvedThroughWorldMs<=preview.startWorldMs||w.approvedThroughWorldMs>preview.processedWorldMs||w.jobId===historical.jobId||w.jobId===preview.priorActivityApprovalId)throw Error('first scope changed or not exactly approved');
const existing=(await run("SELECT count(*) n FROM world63_pop_activity_approval_v1 WHERE activity_approval_id=?",[w.jobId])).results[0].n;if(existing!==0)throw Error('job already exists; use exact recovery not a new proposal');
const mode='formal-pop-activity-incremental-queue-v1',scope={mode,jobId:w.jobId,priorActivityApprovalId:preview.priorActivityApprovalId,initializationJobId:historical.jobId,initializationApprovalId:historical.jobId,formalDatabaseHash:historical.formalDatabaseHash,sourcePlanDigest:'4ff6a92ceec823cb09967e40d1c93b5e7f42d64c95006341c3cafbf5340312e6',migrationApprovalReceipt:w.migrationApprovalReceipt,activityApprovalReceipt:w.activityApprovalReceipt,originDistrict:preview.originDistrict,startWorldMs:preview.startWorldMs,endWorldMs:w.approvedThroughWorldMs,issuedRealMs:w.issuedRealMs,expiresRealMs:w.expiresRealMs,maxClaimsHour:w.maxClaimsHour,approvedCount:1536,...Object.fromEntries(pins.map(k=>[k,preview[k]])),entries:preview.entries};
const order=['jobId','priorActivityApprovalId','initializationJobId','initializationApprovalId','formalDatabaseHash','sourcePlanDigest','migrationApprovalReceipt','activityApprovalReceipt','originDistrict','startWorldMs','endWorldMs','issuedRealMs','expiresRealMs','maxClaimsHour','approvedCount',...pins],entryKeys=['receiptId','approvalHash','firstOrdinal','lastOrdinal'];
scope.scopeDigest=await sha(JSON.stringify([mode,...order.map(k=>scope[k]),scope.entries.map(x=>entryKeys.map(k=>x[k]))]));
const pinProposal={verified:false,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','activityApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,scope[k]]))};
return {proposalOnly:true,requiresReleaseOwnerApprovalVerification:true,authorizesNewActivity:false,productionWrites:0,privateScopeJSON:JSON.stringify(scope),pinProposal,historicalInitializationPin,publicSummary:{district:scope.originDistrict,approvedCount:scope.approvedCount,partitions:scope.entries.length,worldVersion:preview.worldVersion,processedWorldMs:preview.processedWorldMs,startWorldMs:scope.startWorldMs,endWorldMs:scope.endWorldMs,stepsPerPartition:Math.ceil((scope.endWorldMs-scope.startWorldMs)/7200000),claimsBudget:scope.maxClaimsHour,newScopeDigest:scope.scopeDigest,actualD1RowsRead:rr.meta?.rows_read??null}};
};
