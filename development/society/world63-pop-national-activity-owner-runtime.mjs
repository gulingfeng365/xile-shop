// Prospective shared-composer adapter. The previous writer is not re-enabled;
// historical immutable initialization authorization is used only for READS.
import {parseInitializationScope,makeInitializationPlan,makeNationalInitializationRanges} from './world63-pop-initial-simulation-control.mjs';
import {createFormalPopulationStateInitializer} from './world63-pop-initial-simulation-state.mjs';
import {makeNationalQualificationRanges,previousWindows,nationalQualificationRangeDigest} from './world63-pop-national-600k-ranges.mjs';
import {createFormalNationalActivityOwnerControl} from './world63-pop-national-activity-owner-control.mjs';
import {readFormalApprovedCatchupBound} from './world63-formal-catchup-approved-bound-read.mjs';
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const pf=['verified','verifiedFormalDatabase','scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs'];
const strict=(o,ks)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const rangeKeys=['originDistrict','firstOrdinal','lastOrdinal','campaignId','approvalId'];
export function createActivityInitializationJobVerifier({initializationDeploymentApproval}={}){
 const pin=Object.isFrozen(initializationDeploymentApproval)&&strict(initializationDeploymentApproval,pf)&&initializationDeploymentApproval.verified===true&&initializationDeploymentApproval.verifiedFormalDatabase===true?initializationDeploymentApproval:null;
 let cached=null;
 return async function readApprovedInitializationJob(env,q){
  if(!pin||!q||q.jobId!==pin.jobId||q.initializationApprovalId!==pin.jobId||q.formalDatabaseHash!==pin.formalDatabaseHash||!env?.XILE_DB?.batch)return null;
  try{
   const db=env.XILE_DB,rows=await db.batch([
    db.prepare('SELECT * FROM world63_pop_initial_simulation_job_v1 WHERE job_id=?').bind(q.jobId),
    db.prepare(`SELECT COUNT(*) n FROM world63_pop_initial_simulation_wave_v1 w LEFT JOIN world63_pop_initial_simulation_wave_outcome_v1 o ON o.wave_id=w.wave_id WHERE w.job_id=? AND (o.wave_id IS NULL OR o.state='blocked')`).bind(q.jobId),
    db.prepare('SELECT COUNT(*) n FROM world63_pop_initial_simulation_revocation_v1 WHERE initialization_approval_id=?').bind(q.jobId)]);
   const r=rows?.[0]?.results?.[0];
   if(rows?.length!==3||rows[0].results.length!==1||rows[1].results?.[0]?.n!==0||rows[2].results?.[0]?.n!==0||!r||r.job_id!==q.jobId||r.scope_digest!==pin.scopeDigest||r.approved_count!==600000||!Number.isSafeInteger(r.created_real_ms)||r.created_real_ms<pin.issuedRealMs||r.created_real_ms>=pin.expiresRealMs)return null;
   if(!cached||cached.raw!==r.manifest_json){
    // Parse at its actual historical creation time, not current time. The
    // historical pin never authorizes any new initialization operation.
    const m=await parseInitializationScope(r.manifest_json,r.created_real_ms);
    if(!m||!same(m,pin,pf.slice(2))||m.approvedCount!==600000)return null;
    const exact=makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges());
    if(m.ranges.length!==exact.length||m.ranges.some((a,i)=>!same(a,exact[i],rangeKeys)))return null;
    const slots=await makeInitializationPlan(m),sourcePlanDigest=await nationalQualificationRangeDigest();
    const slotProofs=Object.freeze(slots.map(x=>Object.freeze({originDistrict:x.originDistrict,firstOrdinal:x.firstOrdinal,lastOrdinal:x.lastOrdinal,receiptId:x.receiptId,approvalHash:x.approvalHash})));
    cached={raw:r.manifest_json,proof:Object.freeze({verified:true,jobId:m.jobId,initializationApprovalId:m.jobId,approvedCount:m.approvedCount,sourcePlanDigest,slotProofs,...Object.fromEntries(pins.map(k=>[k,m[k]]))})};
   }
   return same(cached.proof,q,pins)?cached.proof:null
  }catch{return null}
 }
}
export function createFormalActivityOwnerRuntime({authorize,c38,readClock,readProcessedClock,activityDeploymentApproval,initializationDeploymentApproval,now=Date.now}={}){
 // Read-only state access. No callback can authorize new initialization.
 const stateInitializer=createFormalPopulationStateInitializer({c38,readApprovedInitializationScope:async()=>null});
 const readApprovedInitializationJob=createActivityInitializationJobVerifier({initializationDeploymentApproval});
 return createFormalNationalActivityOwnerControl({authorize,stateInitializer,readClock,readProcessedClock,readApprovedCatchupBound:env=>readFormalApprovedCatchupBound(env,{now}),readApprovedInitializationJob,deploymentApproval:activityDeploymentApproval,now});
}
// Exposed only for reproducible isolated packed-runtime parity tests.
export {formalActivityOwnerFeed,formalActivityOwnerScopeDigest,parseFormalActivityOwnerScope,formalActivityOwnerPlan,classifyFormalActivityClock,createFormalNationalActivityOwnerControl} from './world63-pop-national-activity-owner-control.mjs';
