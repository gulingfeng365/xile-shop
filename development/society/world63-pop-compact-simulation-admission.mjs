// Actual durable admission to the simulation scheduler, not identity creation,
// not proof of life, housing, work, presence or rights. Reuse #891 canonical
// evidence; no second identity store, no raw C38 source identity fields.
import {createCompactIdentityReviewLedger,formalCompactIdentityReviewAuthority,readCompactIdentityReviewLiveScope,compactIdentityReviewScopeHash} from './world63-pop-compact-identity-review.mjs';
import {populationIndexInfo,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
export const compactSimulationAdmissionAuthority=Symbol('independently approved compact simulation scheduler admission');
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const fields=['approvalId','campaignId','campaignHash','originDistrict','firstOrdinal','lastOrdinal','approvalReceipt',...pins];
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>=1&&x.length<=128&&x.trim()===x,N=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]),get=(db,s,...a)=>db.prepare(s).bind(...a).first(),districts=new Map(populationIndexInfo().districts.map(d=>[d.district,d]));
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const fail=(code,retryable=false)=>({ok:false,code,retryable,simulationAdmitted:0,newSimulationAdmitted:0,identityMembersAdded:0,lifeEventsAdded:0,actualEmploymentAdded:0,rightsAuthority:false});
export async function compactSimulationAdmissionApprovalHash(x){return x&&fields.every(k=>Object.hasOwn(x,k))?hash(['formal-compact-simulation-admission-approval-v1',...fields.map(k=>x[k])]):null}
const approvalSQL=`SELECT a.approval_id approvalId,a.campaign_id campaignId,a.campaign_hash campaignHash,a.origin_district originDistrict,a.first_ordinal firstOrdinal,a.last_ordinal lastOrdinal,a.approval_receipt approvalReceipt,a.epoch_id epochId,a.epoch_at epochAt,a.manifest_id manifestId,a.source_identity_root sourceIdentityRoot,a.allocation_hash allocationHash,a.base_range_plan_hash baseRangePlanHash,a.append_tranche_id appendTrancheId,a.approval_hash approvalHash
 FROM world63_pop_simulation_admission_approval_v1 a WHERE a.approval_id=? AND a.origin_district=? AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id)`;
const committedSQL=`SELECT a.receipt_id receiptId,a.approval_id approvalId,a.approval_hash approvalHash,a.admitted_world_version admittedWorldVersion,a.admitted_world_ms admittedWorldMs,r.campaign_id campaignId,r.campaign_hash campaignHash,r.epoch_id epochId,r.epoch_at epochAt,r.manifest_id manifestId,r.source_identity_root sourceIdentityRoot,r.allocation_hash allocationHash,r.base_range_plan_hash baseRangePlanHash,r.append_tranche_id appendTrancheId,r.origin_district originDistrict,r.first_ordinal firstOrdinal,r.last_ordinal lastOrdinal,r.reviewed_count count,r.merkle_root merkleRoot,r.identity_scope_hash scopeHash
 FROM world63_pop_simulation_admission_v1 a JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=a.receipt_id JOIN world63_pop_simulation_admission_approval_v1 p ON p.approval_id=a.approval_id AND p.origin_district=r.origin_district AND p.approval_hash=a.approval_hash WHERE a.receipt_id=? AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)`;
function valid(q){const d=districts.get(q?.originDistrict);return !!d&&K(q.approvalId)&&K(q.campaignId)&&K(q.epochId)&&N(q.epochAt)&&pins.slice(2).every(k=>H(q[k]))&&N(q.worldVersion)&&q.worldVersion>0&&N(q.worldMs)&&q.worldMs>=q.epochAt&&N(q.firstOrdinal)&&N(q.count)&&q.count>0&&q.count<=512&&q.firstOrdinal>=d.ordinalFirst&&q.firstOrdinal+q.count-1<=d.ordinalLast}
export function createCompactSimulationAdmission({c38:C,readApprovedReviewScope,readApprovedSimulationScope}={}){
 const review=createCompactIdentityReviewLedger({c38:C,readApprovedReviewScope}),busy=new Set();let active=0;
 async function scope(env,q){
  const x=await get(env.XILE_DB,approvalSQL,q.approvalId,q.originDistrict),trusted=await readApprovedSimulationScope(env,q);
  return x&&trusted?.verified===true&&same(x,trusted,[...fields,'approvalHash'])&&H(x.approvalHash)&&await compactSimulationAdmissionApprovalHash(x)===x.approvalHash&&same(x,q,pins)&&x.campaignId===q.campaignId&&q.firstOrdinal>=x.firstOrdinal&&q.firstOrdinal+q.count-1<=x.lastOrdinal?x:null
 }
 const view=(c,r,q,replayed)=>r&&r.approvalId===c.approvalId&&r.approvalHash===c.approvalHash&&same(r,q,pins)&&r.campaignId===q.campaignId&&r.campaignHash===c.campaignHash&&r.originDistrict===q.originDistrict&&r.firstOrdinal===q.firstOrdinal&&r.lastOrdinal===q.firstOrdinal+q.count-1&&r.count===q.count?{ok:true,contract:'formal-compact-simulation-admission-v1',receiptId:r.receiptId,approvalId:r.approvalId,originDistrict:r.originDistrict,firstOrdinal:r.firstOrdinal,count:r.count,simulationAdmitted:r.count,newSimulationAdmitted:replayed?0:r.count,replayed,admittedWorldVersion:r.admittedWorldVersion,identityMembersAdded:0,lifeEventsAdded:0,actualEmploymentAdded:0,rightsAuthority:false,actualActiveResidentsAdded:0}:null;
 async function admit(env,q,authority){
  if(authority!==compactSimulationAdmissionAuthority||typeof readApprovedSimulationScope!=='function'||!valid(q)||!env?.XILE_DB?.prepare)return fail('simulation-scope-required');
  const lock=q.originDistrict;if(active>=4||busy.has(lock))return fail('simulation-busy',true);active++;busy.add(lock);
  let c,w,attempted=false;
  try{c=await scope(env,q);if(!c)return fail('simulation-approval-required');
   // Creates the same durable review receipt used by #891 OR reuses the exact
   // existing receipt without source replay. Review alone never grants admission.
   w=await review.commit(env,q,formalCompactIdentityReviewAuthority);if(!w?.ok)return fail('simulation-source-unverified',w?.retryable===true);
   const old=await get(env.XILE_DB,committedSQL,w.receiptId);if(old)return view(c,old,q,true)??fail('simulation-admission-conflict');
   const h=await readCompactIdentityReviewLiveScope(env,q,q.originDistrict,formalCompactIdentityReviewAuthority),again=await scope(env,q);if(!h||!again||again.approvalHash!==c.approvalHash||h.worldVersion<w.reviewedWorldVersion)return fail('simulation-scope-changed',true);
   attempted=true;
   try{await env.XILE_DB.prepare('INSERT INTO world63_pop_simulation_admission_v1(receipt_id,approval_id,approval_hash,admitted_world_version,admitted_world_ms) VALUES(?,?,?,?,?)').bind(w.receiptId,c.approvalId,c.approvalHash,h.worldVersion,h.processedMs).run()}catch{const r=await get(env.XILE_DB,committedSQL,w.receiptId);return view(c,r,q,true)??fail('simulation-commit-conflict',true)}
   return view(c,await get(env.XILE_DB,committedSQL,w.receiptId),q,false)??fail('simulation-commit-unknown');
  }catch{if(attempted&&w&&c){try{const r=await get(env.XILE_DB,committedSQL,w.receiptId);if(r)return view(c,r,q,true)??fail('simulation-commit-unknown')}catch{}return fail('simulation-commit-unknown')}return fail('simulation-source-unavailable',true)}
  finally{active--;busy.delete(lock)}
 }
 async function lookup(env,q,authority){
  if(authority!==compactSimulationAdmissionAuthority||!N(q?.ordinal)||q.ordinal<1||q.ordinal>25000000||!env?.XILE_DB?.prepare)return null;
  try{const w=await review.lookup(env,q,formalCompactIdentityReviewAuthority);if(!w?.identityReviewed)return null;
   const r=await get(env.XILE_DB,committedSQL,w.receiptId),b=resolveGeneratedPopulation(q.ordinal,q);if(!r||!b||!same(r,q,pins)||r.originDistrict!==b.baselineDistrict||r.scopeHash!==w.scopeHash||r.merkleRoot!==w.merkleRoot||r.firstOrdinal!==w.firstOrdinal||r.count!==w.count||!N(r.admittedWorldVersion))return null;
   const h=await readCompactIdentityReviewLiveScope(env,q,r.originDistrict,formalCompactIdentityReviewAuthority);if(!h||h.worldVersion<r.admittedWorldVersion||w.reviewedWorldVersion>r.admittedWorldVersion||r.admittedWorldMs>h.processedMs)return null;
   return {ok:true,contract:'formal-compact-simulation-admitted-identity-v1',ordinal:w.ordinal,cid:w.cid,generation:1,receiptId:w.receiptId,scopeHash:w.scopeHash,admittedWorldVersion:r.admittedWorldVersion,originDistrict:r.originDistrict,simulationAdmitted:true,currentGameplayState:null,rightsAuthority:false,actualPresence:null,actualPresenceVerified:false};
  }catch{return null}
 }
 // This is the downstream scheduler input, not an employment or activity writer.
 // A real current C38 same-instance receipt is required for state classification.
 // Unknown people can receive only a request for a legitimate life fact, never
 // an asserted active-resident task. Actual domain owner remains sole writer.
 async function dispatchInput(env,q,authority){
  if(authority!==compactSimulationAdmissionAuthority)return null;
  try{const i=await lookup(env,q,authority);if(!i)return null;
   const h=await readCompactIdentityReviewLiveScope(env,q,i.originDistrict,formalCompactIdentityReviewAuthority);if(!h)return null;
   const planned={...Object.fromEntries(pins.map(k=>[k,q[k]])),originDistrict:i.originDistrict,firstOrdinal:i.ordinal,count:1,worldVersion:h.worldVersion,worldMs:h.processedMs};
   const v=await C.readFormalPopIdentityBatch(env,planned,C.formalPopIdentityBatchAuthority),proof=await C.verifyFormalPopIdentityBatchReceipt(v,planned,C.formalPopIdentityBatchAuthority),r=v?.rows?.[0];
   if(!v?.ok||!proof?.ok||!H(proof.batchReceipt)||!same(v.scope,q,pins)||v.scope.worldVersion<h.worldVersion||v.rows.length!==1||r.ordinal!==i.ordinal||r.registeredCid!==i.cid||r.generation!==i.generation||!await lookup(env,q,authority))return null;
   const actual=r.materialized===true&&r.lifeState==='active';
   return {...i,ok:true,contract:'formal-compact-simulation-dispatch-input-v1',observedWorldVersion:v.scope.worldVersion,identityBatchReceipt:proof.batchReceipt,materialized:r.materialized===true,currentLifeState:r.materialized===true?r.lifeState??null:null,currentOccupation:actual?r.currentOccupation??null:null,dispatchKind:actual?'verified-active-domain-owner-review':r.materialized===true&&r.lifeState!=null?'recorded-life-state-not-active':'needs-real-life-fact',actualActivityScheduled:false,actualPresence:null,actualPresenceVerified:false,rightsAuthority:false};
  }catch{return null}
 }
 return Object.freeze({admit,lookup,dispatchInput})
}
