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
 JOIN heads h ON h.state_id=e.stateId AND h.rn=1 AND h.activity_approval_id=p.scope_id
 AND h.approval_hash=p.scope_digest AND h.receipt_id=e.receiptId AND h.state_hash=e.stateHash
 WHERE p.expires_real_ms<=CAST(strftime('%s','now') AS INTEGER)*1000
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
