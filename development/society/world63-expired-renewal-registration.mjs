// Private adapter for the original #1021 queue register transaction. A new
// approval row alone cannot steal an old partition. The old slot and latest
// tick are re-read; SQL then rechecks the exact same proof atomically.
import {renewalOldJobsSQL,renewalOldSlotsSQL} from './world63-expired-national-renewal-planner.mjs';
import {expiredHandoverFields} from './world63-expired-activity-handover-migration.mjs';
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const N=(x,m=0)=>Number.isSafeInteger(x)&&x>=m,H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),eq=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
export const expiredLineageClaimBudgetSQL=`SELECT count(*) n FROM world63_pop_activity_queue_claim_v1 c WHERE c.real_hour=?2 AND c.job_id IN(SELECT ?1 UNION SELECT x.old_job_id FROM world63_pop_activity_queue_expired_handover_v1 x WHERE x.new_job_id=?1 UNION SELECT y.new_job_id FROM world63_pop_activity_queue_expired_handover_v1 y WHERE y.old_job_id IN(SELECT x.old_job_id FROM world63_pop_activity_queue_expired_handover_v1 x WHERE x.new_job_id=?1))`;
const ok=(x)=>x?.success===true&&Array.isArray(x.results);
const sameHead=(x,e)=>x.state_id===e.stateId&&x.receipt_id===e.receiptId&&x.state_hash===e.stateHash&&x.first_ordinal===e.firstOrdinal&&x.last_ordinal===e.lastOrdinal&&x.sequence===e.sequence&&x.cursor_hash===e.cursorHash&&x.through_world_ms===e.throughWorldMs&&x.world_version===e.worldVersion&&x.processed_world_ms===e.processedWorldMs&&x.clock_revision===e.clockRevision&&x.clock_world_ms===e.clockWorldMs;
export function createExpiredRenewalRegistrationOwner({job,readProcessedClock,isVerifiedRenewalJob,now=Date.now}={}){
 const e=job?.renewalEvidence,s=job&&JSON.parse(job.scopeRaw),entryMap=new Map(e?.entries?.map(x=>[x.receiptId,x])??[]);
 const valid=()=>typeof isVerifiedRenewalJob==='function'&&isVerifiedRenewalJob(job)&&e&&s&&N(now(),e.oldExpiry)&&now()>=s.issuedRealMs&&now()<s.expiresRealMs&&e.entries.length===s.entries.length&&entryMap.size===s.entries.length&&s.endWorldMs===e.committedCutoff;
 async function latest(env){
  if(!valid()||!env?.XILE_DB?.batch)return null;
  try{
   const db=env.XILE_DB,r=await db.batch([db.prepare(renewalOldJobsSQL).bind(JSON.stringify([e.oldJobId])),db.prepare(renewalOldSlotsSQL).bind(JSON.stringify([e.oldJobId]))]);
   if(r.length!==2||r.some(x=>!ok(x))||r[0].results.length!==1)return null;
   const j=r[0].results[0],map=new Map(r[1].results.map(x=>[x.receipt_id,x]));
   if(j.job_id!==e.oldJobId||j.scope_digest!==e.oldScopeDigest||j.expires_real_ms!==e.oldExpiry||j.end_world_ms!==s.endWorldMs||j.max_claims_hour!==s.maxClaimsHour||j.initialization_approval_id!==s.initializationApprovalId||j.origin_district!==s.originDistrict||!eq(j,s,pins)||j.revocationCount!==0||j.unresolvedClaims!==0||j.claimedSlots!==0||map.size!==r[1].results.length)return null;
   for(const x of e.entries){const v=map.get(x.receiptId);if(!v||v.status!=='ready'||v.claim_id!==null||v.revocationCount!==0||!sameHead(v,x)||v.latestSequence!==x.sequence||v.latestHash!==x.cursorHash||v.latestThrough!==x.throughWorldMs||v.latestApprovalId!==s.priorActivityApprovalId||v.latestStateHash!==x.stateHash||v.latestReceipt!==x.receiptId||v.latestWorldVersion!==x.worldVersion||v.latestProcessed!==x.processedWorldMs||v.latestClockRevision!==x.clockRevision||v.latestClockWorld!==x.clockWorldMs||v.initializationApprovalHash!==x.approvalHash)return null}
   return map;
  }catch{return null}
 }
 const row=(x,at)=>Object.fromEntries(expiredHandoverFields.map(k=>[k,{old_job_id:e.oldJobId,old_scope_digest:e.oldScopeDigest,new_job_id:s.jobId,new_scope_digest:s.scopeDigest,state_id:x.stateId,receipt_id:x.receiptId,state_hash:x.stateHash,sequence:x.sequence,cursor_hash:x.cursorHash,through_world_ms:x.throughWorldMs,prior_activity_approval_id:s.priorActivityApprovalId,world_version:x.worldVersion,processed_world_ms:x.processedWorldMs,clock_revision:x.clockRevision,clock_world_ms:x.clockWorldMs,old_expires_real_ms:e.oldExpiry,new_approval_receipt:s.activityApprovalReceipt,observed_real_ms:at}[k]]));
 return Object.freeze({async live(env){if(!valid())return false;try{const r=await env.XILE_DB.prepare('SELECT COUNT(*) n FROM world63_pop_activity_revocation_v1 WHERE activity_approval_id=?').bind(e.oldJobId).first();return r?.n===0}catch{return false}},async preview(env,args){if(!valid()||args?.originDistrict!==s.originDistrict||args.afterOrdinal!==s.entries[0].firstOrdinal-1||args.limit!==s.entries.length||!await latest(env))return {ok:false,code:'expired-predecessor-not-exact'};const c=await readProcessedClock(env);if(c?.ok!==true||c.source!=='formal-committed-processed-clock-v1'||!eq(c,s,['epochId','epochAt'])||!N(c.worldVersion,1)||!N(c.processedWorldMs,s.endWorldMs))return {ok:false,code:'renewal-committed-head-unavailable'};
  return {ok:true,...Object.fromEntries(pins.map(k=>[k,s[k]])),originDistrict:s.originDistrict,initializationApprovalId:s.initializationApprovalId,priorActivityApprovalId:s.priorActivityApprovalId,startWorldMs:s.startWorldMs,approvedCount:s.approvedCount,entries:s.entries,worldVersion:c.worldVersion,processedWorldMs:c.processedWorldMs,requiresFreshApproval:true,authorizesQueueRegistration:false};
 },async rowsForRegistration(env,scope,slots){if(!valid()||JSON.stringify(scope)!==job.scopeRaw||!Array.isArray(slots)||slots.length!==s.entries.length||!await latest(env))return null;const at=now(),out=[];
  for(const v of slots){const x=entryMap.get(v.receipt_id);if(!x||!sameHead(v,x))return null;out.push(row(x,at))}return out;
 },async existing(env,scope){if(!valid()||JSON.stringify(scope)!==job.scopeRaw)return false;const r=await env.XILE_DB.prepare('SELECT * FROM world63_pop_activity_queue_expired_handover_v1 WHERE new_job_id=?').bind(s.jobId).all();if(!ok(r)||r.results.length!==e.entries.length)return false;const map=new Map(r.results.map(x=>[x.receipt_id,x]));return e.entries.every(x=>{let h=map.get(x.receiptId);return h&&eq(h,row(x,h.observed_real_ms),expiredHandoverFields)&&N(h.observed_real_ms,e.oldExpiry)&&h.observed_real_ms>=s.issuedRealMs&&h.observed_real_ms<s.expiresRealMs})}});
}
