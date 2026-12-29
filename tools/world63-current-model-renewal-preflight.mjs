// Exact continuation only: this read-only candidate never opens/writes a scope.
// No initial baseline fallback. Use only inside the authorized release process.
import {currentBaselineEligibleCTE,prepareCurrentBaselineEntries,signCurrentBaselineForPrivateDeployment} from './world63-current-model-baseline-preflight.mjs';
export const currentRenewalCTE=currentBaselineEligibleCTE+`
, prior AS (
 SELECT a.scope_id,a.scope_digest,a.expires_real_ms,x.value entry
 FROM world63_pop_current_activity_epoch_v1 a JOIN json_each(a.scope_json,'$.entries') x
 WHERE a.scope_id=? AND a.approved_partition_count=1291 AND a.approved_initialized_count=585570
), heads AS (
 SELECT h.*,row_number() OVER(PARTITION BY state_id ORDER BY sequence DESC) rn
 FROM world63_pop_current_activity_tick_v1 h
), renewed AS (
 SELECT e.stateId,e.receiptId,e.stateHash,e.initializationApprovalId,e.initializationApprovalHash,
 e.originDistrict,e.firstOrdinal,e.lastOrdinal,e.initializedCount,e.oldSequence,e.oldHash,e.oldThroughWorldMs,
 p.scope_id previousScopeId,h.sequence currentSequence,h.tick_hash currentHash,h.through_world_ms currentThroughWorldMs,
 h.clock_revision currentClockRevision,h.clock_world_ms currentClockWorldMs,e.oldClockRevision,e.oldClockWorldMs,
 e.epochId,e.epochAt,e.manifestId,e.sourceIdentityRoot,e.allocationHash,e.baseRangePlanHash,e.appendTrancheId,e.baselineWorldVersion,e.baselineWorldMs
 FROM eligible e JOIN prior p ON json_extract(p.entry,'$.stateId')=e.stateId
 JOIN heads h ON h.state_id=e.stateId AND h.rn=1 AND h.receipt_id=e.receiptId AND h.state_hash=e.stateHash
 JOIN world63_pop_current_activity_epoch_v1 hs ON hs.scope_id=h.activity_approval_id AND hs.scope_digest=h.approval_hash
 JOIN json_each(hs.scope_json,'$.entries') hx ON json_extract(hx.value,'$.stateId')=e.stateId
 AND json_extract(hx.value,'$.receiptId')=e.receiptId AND json_extract(hx.value,'$.stateHash')=e.stateHash
 AND json_extract(hx.value,'$.firstOrdinal')=e.firstOrdinal AND json_extract(hx.value,'$.lastOrdinal')=e.lastOrdinal
 AND json_extract(hx.value,'$.initializedCount')=e.initializedCount
 WHERE (h.activity_approval_id=p.scope_id AND h.approval_hash=p.scope_digest OR
  (h.activity_approval_id<>p.scope_id
   AND hs.rowid<(SELECT rowid FROM world63_pop_current_activity_epoch_v1 WHERE scope_id=p.scope_id)
   AND json_extract(p.entry,'$.previousScopeId') IS NOT NULL
   AND json_extract(p.entry,'$.currentSequence')=h.sequence
   AND json_extract(p.entry,'$.currentHash')=h.tick_hash
   AND json_extract(p.entry,'$.currentThroughWorldMs')=h.through_world_ms
   AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_tick_v1 z WHERE z.state_id=e.stateId AND z.activity_approval_id=p.scope_id AND z.approval_hash=p.scope_digest)))
 AND p.expires_real_ms<=CAST(strftime('%s','now') AS INTEGER)*1000
 AND h.sequence>0 AND h.through_world_ms<=e.baselineWorldMs AND h.world_version<=e.baselineWorldVersion
 AND h.processed_world_ms<=e.baselineWorldMs AND h.clock_world_ms<=e.baselineWorldMs+300000
 AND json_extract(p.entry,'$.receiptId')=e.receiptId AND json_extract(p.entry,'$.stateHash')=e.stateHash
 AND json_extract(p.entry,'$.firstOrdinal')=e.firstOrdinal AND json_extract(p.entry,'$.lastOrdinal')=e.lastOrdinal
 AND json_extract(p.entry,'$.initializedCount')=e.initializedCount
 AND json_extract(p.entry,'$.oldSequence')=e.oldSequence AND json_extract(p.entry,'$.oldHash')=e.oldHash
 AND json_extract(p.entry,'$.oldThroughWorldMs')=e.oldThroughWorldMs
 AND NOT EXISTS (SELECT 1 FROM world63_pop_current_activity_epoch_v1 z JOIN json_each(z.scope_json,'$.entries') y
 WHERE json_extract(y.value,'$.stateId')=e.stateId AND z.rowid>(SELECT rowid FROM world63_pop_current_activity_epoch_v1 WHERE scope_id=p.scope_id))
)`;
export const currentRenewalManifestSQL=currentRenewalCTE+' SELECT * FROM renewed ORDER BY firstOrdinal';
export const currentRenewalManifestPageSQL=currentRenewalCTE+' SELECT * FROM renewed WHERE firstOrdinal>? AND baselineWorldVersion=? AND baselineWorldMs=? ORDER BY firstOrdinal LIMIT 64';
export const currentRenewalAggregateSQL=currentRenewalCTE+' SELECT count(*) partitions,sum(initializedCount) people,count(distinct stateId) states,count(distinct receiptId) receipts,count(distinct originDistrict) districts,min(currentThroughWorldMs) earliest,max(currentThroughWorldMs) latest,min(currentSequence) minSeq,max(currentSequence) maxSeq,min(baselineWorldVersion) version,min(baselineWorldMs) worldMs FROM renewed';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=Number.isSafeInteger,K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x);
export function prepareCurrentRenewalEntries(rows,{previousScopeId,authoritativeClock}={}){
 if(!K(previousScopeId)||!Array.isArray(rows)||rows.length!==1291||rows.some(e=>e.previousScopeId!==previousScopeId||!N(e.currentSequence)||e.currentSequence<=0||!H(e.currentHash)||!N(e.currentThroughWorldMs)||e.currentThroughWorldMs<e.oldThroughWorldMs||e.currentThroughWorldMs>e.baselineWorldMs||!N(e.currentClockRevision)||!N(e.currentClockWorldMs)||e.currentClockRevision>authoritativeClock?.clockRevision||e.currentClockWorldMs>authoritativeClock?.authoritativeWorldMs))throw Error('renewal predecessor/cursor/clock proof changed');
 return prepareCurrentBaselineEntries(rows,{expectedPartitions:1291,expectedInitialized:585570,authoritativeClock});
}
// Sign only when parent has exact new authorization. This wrapper forbids all rebasing.
export async function signCurrentRenewalForPrivateDeployment(base,opts){
 if(!base||base.entries?.length!==1291||base.entries.some(e=>!K(e.previousScopeId)||e.previousScopeId===opts?.scopeId||!N(e.currentSequence)||e.currentSequence<=0||!H(e.currentHash)))throw Error('renewal must retain all durable heads');
 return signCurrentBaselineForPrivateDeployment(base,opts);
}

// Pure preparation: exact committed DB state and durable clock floors, not a
// simulated live time packet. Registration does not require positive elapsed time.
export function prepareCurrentRenewalRegistration(rows,{previousScopeId,committedHead}={}){
 const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId','baselineWorldVersion','baselineWorldMs'];
 const fields=['stateId','receiptId','stateHash','initializationApprovalId','initializationApprovalHash','originDistrict','firstOrdinal','lastOrdinal','initializedCount','oldSequence','oldHash','oldThroughWorldMs','previousScopeId','currentSequence','currentHash','currentThroughWorldMs'];
 if(!K(previousScopeId)||!Array.isArray(rows)||rows.length!==1291||rows.reduce((n,e)=>n+e.initializedCount,0)!==585570||new Set(rows.map(e=>e.stateId)).size!==1291||new Set(rows.map(e=>e.receiptId)).size!==1291)throw Error('renewal partition proof changed');
 const h=rows[0];
 if(committedHead?.source!=='formal-committed-head-only-v1'||committedHead.worldVersion!==h.baselineWorldVersion||committedHead.processedWorldMs!==h.baselineWorldMs||committedHead.epochId!==h.epochId||committedHead.epochAt!==h.epochAt||!N(h.baselineWorldMs)||!N(h.baselineWorldVersion))throw Error('exact committed head required');
 if(rows.some((e,i)=>!pins.every(k=>e[k]===h[k])||i>0&&rows[i-1].lastOrdinal>=e.firstOrdinal||e.previousScopeId!==previousScopeId||!N(e.currentSequence)||e.currentSequence<=0||!H(e.currentHash)||!N(e.currentThroughWorldMs)||e.currentThroughWorldMs<e.oldThroughWorldMs||e.currentThroughWorldMs>e.baselineWorldMs||!N(e.oldClockRevision)||!N(e.currentClockRevision)||!N(e.oldClockWorldMs)||!N(e.currentClockWorldMs)||e.oldClockWorldMs>h.baselineWorldMs+300000||e.currentClockWorldMs>h.baselineWorldMs+300000))throw Error('exact durable renewal evidence changed');
 return {...Object.fromEntries(pins.map(k=>[k,h[k]])),baselineClockRevision:Math.max(...rows.flatMap(e=>[e.oldClockRevision,e.currentClockRevision])),baselineClockWorldMs:Math.max(h.baselineWorldMs,...rows.flatMap(e=>[e.oldClockWorldMs,e.currentClockWorldMs])),entries:rows.map(e=>Object.fromEntries(fields.map(k=>[k,e[k]]))),approvedPartitionCount:1291,approvedInitializedCount:585570,registrationClockPolicy:'committed-head-only'};
}
