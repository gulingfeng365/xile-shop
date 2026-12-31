// #849 read-side owner boundary. No public route, qualification issuance,
// appointments, wages, checkpoint writes or new population identities.
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {evaluateFormalJobAssessmentBatch,formalJobAssessmentAuthority} from './world63-formal-job-assessment-batch.mjs';
export const formalAssessmentOwnerReadAuthority=Symbol('private formal assessment owner read');
const districtIndex=new Map(populationIndexInfo().districts.map(d=>[d.district,d]));
const U={actualAvailableVacancies:null,approvedPayrollBudget:null,qualifiedToApply:null,authorizesEmployment:false,authorizesPay:false,authorizesAttendance:false,writes:0,actualEmploymentAdded:0};
const N=x=>Number.isSafeInteger(x)&&x>=0,K=x=>typeof x==='string'&&x.length>0&&x.length<=180&&x.trim()===x,H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const fields=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const fail=code=>({ok:false,code,checkpointPermitted:false,...U});
function valid(q){const d=districtIndex.get(q?.originDistrict);return d&&d.city===q.city&&N(q.firstOrdinal)&&N(q.count)&&q.count>=1&&q.count<=512&&q.firstOrdinal>=d.ordinalFirst&&q.firstOrdinal+q.count-1<=d.ordinalLast&&K(q.campaignId)&&K(q.partitionId)&&K(q.epochId)&&N(q.epochAt)&&N(q.worldVersion)&&q.worldVersion>0&&N(q.worldMs)&&q.worldMs>=q.epochAt&&[q.manifestId,q.sourceIdentityRoot,q.allocationHash,q.baseRangePlanHash,q.appendTrancheId].every(H)}
function inspect(v,q){
 if(v?.ok!==true||v.contract!=='formal-pop-identity-batch-v1'||v.writes!==0||v.actualEmploymentAdded!==0||!same(v.scope,q,fields)||!N(v.scope.worldVersion)||v.scope.worldVersion<q.worldVersion||!N(v.scope.worldMs)||v.scope.worldMs<q.worldMs||v.originDistrict!==q.originDistrict||v.firstOrdinal!==q.firstOrdinal||v.count!==q.count||!Array.isArray(v.rows)||v.rows.length!==q.count)return null;
 const c={identityVerified:0,ageVerified:0,adults:0,underage:0,ageUnknown:0,active:0,lifeUnavailable:0,notActive:0,assigned:0,assignmentUnknown:0,activeAdultWithoutRecordedAssignment:0,currentProfessionProofUnavailable:0};
 const seen=new Set(),qualificationReceipts=new Set();
 for(let i=0;i<v.rows.length;i++){
  const r=v.rows[i];if(r?.ordinal!==q.firstOrdinal+i||typeof r.registeredCid!=='string'||!/^npc-cid-[a-f0-9]{64}$/.test(r.registeredCid)||seen.has(r.registeredCid)||r.generation!==1||!['first-batch-range-v1','append-only-tranche-v1'].includes(r.admissionSource))return null;
  seen.add(r.registeredCid);c.identityVerified++;
  const age=r.adultQualification,ageOK=age?.source==='verified-c38-current-birth'&&age.worldMs===v.scope.worldMs&&typeof age.adult==='boolean';
  if(ageOK){c.ageVerified++;if(age.adult)c.adults++;else c.underage++}else c.ageUnknown++;
  if(r.materialized!==true||r.lifeState==='unknown'||!['active','injured','recovering','incapacitated','deceased'].includes(r.lifeState)){c.lifeUnavailable++;continue}
  if(r.lifeState!=='active'){c.notActive++;continue}c.active++;
  const o=r.currentOccupation;
  if(o!==null){if(K(o?.assignmentId)&&K(o.employerId)&&K(o.roleKey)&&N(o.sector)&&o.sector<12)c.assigned++;else c.assignmentUnknown++;continue}
  if(!Object.hasOwn(r,'currentOccupation')){c.assignmentUnknown++;continue}
  if(!ageOK||!age.adult)continue;c.activeAdultWithoutRecordedAssignment++;
  // Present C38 owner provides null. Any future credential must be current,
  // actor-bound, time-valid and cannot reuse one receipt for two qualifications.
  const p=r.currentQualification;
  if(p==null){c.currentProfessionProofUnavailable++;continue}
  if(p.source!=='formal-current-role-qualification-owner-v1'||p.verified!==true||p.ordinal!==r.ordinal||p.generation!==r.generation||p.worldVersion!==v.scope.worldVersion||!N(p.verifiedAt)||p.verifiedAt>v.scope.worldMs||!N(p.validUntil)||p.validUntil<v.scope.worldMs||!Array.isArray(p.receipts)||p.receipts.length>64)return null;
  const codes=new Set();for(const x of p.receipts){if(!K(x?.receiptId)||qualificationReceipts.has(x.receiptId)||!K(x.code)||codes.has(x.code)||!['met','not-met'].includes(x.result))return null;codes.add(x.code);qualificationReceipts.add(x.receiptId)}
 }
 return c;
}
function readinessSummary(r,s){
 if(r?.ok!==true||r.scope!=='formal-funded-vacancy-readiness-v1'||r.worldVersion!==s.worldVersion||r.worldMs!==s.worldMs||r.writes!==0||r.authorizesEmployment!==false||r.authorizesPay!==false||r.actualAvailableVacancies!==null||r.approvedPayrollBudget!==null||!Array.isArray(r.missingWageObligationTables)||!N(r.recordedTargetPosts)||!N(r.exactRecordedPostReceipts)||r.exactRecordedPostReceipts>r.recordedTargetPosts||!N(r.allReadOnlyPrereqs)||r.allReadOnlyPrereqs>r.exactRecordedPostReceipts)return {state:'unknown-or-stale',coverage:'none'};
 // #1433 is nationwide bakery readiness, never district vacancy coverage.
 return {state:'inspected-not-authorized',coverage:'national-system-bakery-only',recordedPosts:r.recordedTargetPosts,exactSupportedPostReceipts:r.exactRecordedPostReceipts,readOnlyPrerequisitesMet:r.allReadOnlyPrereqs,missingWageObligationTableCount:r.missingWageObligationTables.length,fundedOwnerApprovalVerified:false};
}
export function createFormalAssessmentOwnerRead({identityReader,identityAuthority,readVacancyReadiness,readVerifiedOffers,verifyOfferSnapshot}={}){
 return async function read(env,q,authority){
  if(authority!==formalAssessmentOwnerReadAuthority||!valid(q)||typeof identityReader!=='function'||typeof identityReader.verify!=='function'||identityAuthority==null)return fail('owner-read-scope');
  try{
   q=Object.freeze({...q});
   const v=await identityReader(env,q,identityAuthority),c=inspect(v,q);if(!c)return fail('identity-source-unverified');
   const proof=await identityReader.verify(v,q,identityAuthority);if(proof?.ok!==true||!H(proof.batchReceipt)||proof.batchReceipt!==v.batchReceipt)return fail('identity-owner-proof-unverified');
   const observed=Object.freeze({...q,worldMs:v.scope.worldMs,worldVersion:v.scope.worldVersion});
   let r;try{r=typeof readVacancyReadiness==='function'?await readVacancyReadiness(env,observed):null}catch{}
   const demand=readinessSummary(r,v.scope);
   // Absence of a real signed offer owner never becomes a synthetic empty
   // verified snapshot. No checkpoint means a later verified batch can retry.
   const held={ok:true,contract:'formal-assessment-owner-preflight-v1',state:'awaiting-verified-offer-owner',checkpointPermitted:false,observedScope:v.scope,originDistrict:q.originDistrict,city:q.city,count:q.count,counts:c,demand,...U};
   if(typeof readVerifiedOffers!=='function'||typeof verifyOfferSnapshot!=='function')return held;
   let offers;try{offers=await readVerifiedOffers(env,observed)}catch{return held}
   if(offers?.ok!==true||!Array.isArray(offers.offers)||offers.offers.length>512)return held;
   const sites=new Set();for(const o of offers.offers){if(!K(o?.worksiteReceipt)||sites.has(o.worksiteReceipt))return {...held,state:'offer-snapshot-unverified'};sites.add(o.worksiteReceipt)}
   // Original evaluator verifies exact observed scope, expiry, unique offer
   // and budget receipt, and the independent snapshot owner proof.
   const result=await evaluateFormalJobAssessmentBatch(q,{readIdentityBatch:async()=>v,verifyIdentityBatch:(a,b)=>identityReader.verify(a,b,identityAuthority),readVerifiedOffers:async()=>offers,verifyOfferSnapshot:async(a,b)=>{
    // A rejected receipt object is truthy. Only an explicit approval counts.
    return await verifyOfferSnapshot(env,a,Object.freeze(b))===true;
   }},formalJobAssessmentAuthority);
   if(!result.ok||result.identityBatchReceipt!==proof.batchReceipt)return {...held,state:'offer-snapshot-unverified'};
   return {ok:true,contract:'formal-assessment-owner-preflight-v1',state:'assessment-candidate',checkpointPermitted:true,assessment:result,counts:c,demand,...U,qualifiedToApply:result.counts['eligible-to-apply']};
  }catch{return fail('owner-source-unavailable')}
 };
}
