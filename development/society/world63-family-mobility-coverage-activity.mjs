// Read only the already committed activity for an owner-verified partition.
// These checks do not run a scheduler wave, issue travel or grant assets.
import {createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,ACTIVITY_POLICY,
 ACTIVITY_MAX_STEP_MS,activityNames,formalPopulationActivityApprovalHash,measurePopulationPartition}
 from './world63-pop-national-daily-activity.mjs';

const current=`SELECT a.activity_approval_id activityApprovalId,a.initialization_approval_id initializationApprovalId,
 a.approval_receipt approvalReceipt,a.policy_id policyId,a.epoch_id epochId,a.epoch_at epochAt,
 a.manifest_id manifestId,a.source_identity_root sourceIdentityRoot,a.allocation_hash allocationHash,
 a.base_range_plan_hash baseRangePlanHash,a.append_tranche_id appendTrancheId,a.origin_district originDistrict,
 a.first_ordinal firstOrdinal,a.last_ordinal lastOrdinal,a.start_world_ms startWorldMs,a.end_world_ms endWorldMs,
 a.issued_real_ms issuedRealMs,a.expires_real_ms expiresRealMs,a.approval_hash approvalHash
 FROM world63_pop_activity_tick_v1 t JOIN world63_pop_activity_approval_v1 a
  ON a.approval_hash=t.approval_hash AND a.activity_approval_id=t.activity_approval_id
 WHERE t.state_id=? AND t.sequence=? AND t.tick_hash=? AND a.activity_approval_id=?
 AND t.approved_real_ms>=a.issued_real_ms AND t.approved_real_ms<a.expires_real_ms
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_tick_v1 n WHERE n.state_id=t.state_id AND n.sequence>t.sequence)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=a.activity_approval_id)`;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
export function activityScope({activityApprovalId,sequence,fromWorldMs,throughWorldMs}={}){
 if(typeof activityApprovalId!=='string'||!activityApprovalId.length||activityApprovalId.length>128||
  !natural(sequence)||!sequence||!natural(fromWorldMs)||!natural(throughWorldMs)||throughWorldMs<=fromWorldMs||
  throughWorldMs-fromWorldMs>ACTIVITY_MAX_STEP_MS)return null;
 return Object.freeze({activityApprovalId,sequence,fromWorldMs,throughWorldMs});
}

export async function readCoverageActivity(env,p,pin,scope){
 const {sequence,activityApprovalId,fromWorldMs,throughWorldMs}=scope;
 const input={...pin,receiptId:p.receiptId};
 // The outer reader has already verified this exact partition against
 // the original C38 job and rechecks it on return. Avoid a second source.
 const {readPartitionHead}=createFormalPopulationActivityScheduler({readInitializedPartition:async()=>p});
 const h=await readPartitionHead(env,input,formalPopulationActivityAuthority);
 if(!h?.projectionCurrent||h.sequence!==sequence||h.fromWorldMs!==fromWorldMs||
   h.throughWorldMs!==throughWorldMs||h.activeCount!==p.activeSimulatedActors||
   h.excludedCanonicalOverlays!==p.currentOverlayOrdinals.length)return null;
 const a=await env.XILE_DB.prepare(current).bind(p.stateId,sequence,h.tickHash,activityApprovalId).first();
 if(!a||a.policyId!==ACTIVITY_POLICY||a.initializationApprovalId!==p.initializationApprovalId||
   a.originDistrict!==p.originDistrict||a.firstOrdinal>p.firstOrdinal||a.lastOrdinal<p.lastOrdinal||
   a.startWorldMs>fromWorldMs||a.endWorldMs<throughWorldMs||Object.keys(pin).some(k=>pin[k]!==a[k])||
   await formalPopulationActivityApprovalHash(a)!==a.approvalHash)return null;
 const measured=measurePopulationPartition(p,fromWorldMs,throughWorldMs);
 if(measured.activeCount!==h.activeCount||activityNames.some((k,i)=>
   h.activityMs[k]!==measured.activityMs[i]||h.currentActivityCounts[k]!==measured.currentActivityCounts[i]))return null;
 return {hash:h.tickHash,summary:{simulationOnly:true,sequence,fromWorldMs,throughWorldMs,
  activePeople:h.activeCount,excludedPeople:p.count-h.activeCount,
  personMs:h.activeCount*(throughWorldMs-fromWorldMs)}};
}
