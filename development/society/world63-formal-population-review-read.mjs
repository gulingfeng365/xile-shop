// Server-only formal identity review adapter. Existing C38 private owner
// remains sole authority. This file does not create an HTTP route or binding,
// persist a review cursor, or write any production identity, job or financial state.
import {evaluateFormalJobAssessmentBatch,formalJobAssessmentAuthority} from './world63-formal-job-assessment-read-only.mjs';
export const formalPopulationReviewReadAuthority=Symbol('formal-batch-review-internal-only');
const N=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max,H=n=>typeof n==='string'&&/^[0-9a-f]{64}$/.test(n),K=n=>typeof n==='string'&&n.length>0&&n.length<=180;
const no=(code,retryable=false)=>({ok:false,code,retryable,identityReviewed:0,qualificationReviewed:0,writes:0,actualEmploymentAdded:0,authorizesEmployment:false,authorizesPay:false});
const IMM=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const scopeOk=s=>K(s?.epochId)&&N(s.epochAt,1)&&N(s.worldVersion,1)&&N(s.worldMs,s.epochAt)&&['manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'].every(k=>H(s[k]));
const same=(a,b)=>IMM.every(k=>a?.[k]===b?.[k]);
const queryOk=q=>scopeOk(q)&&K(q.originDistrict)&&N(q.city,0,62)&&N(q.firstOrdinal,1,25000000)&&N(q.count,1,512)&&q.firstOrdinal+q.count-1<=25000000&&K(q.campaignId)&&K(q.partitionId);
const categoryList=['identity-unverified','age-unverified','underage','life-unverified','life-incapacitated','life-injured-or-recovering','deceased','employment-unverified','already-employed','qualification-offer-source-unavailable'];
function summarizeIdentity(v,q){const counts=Object.fromEntries(categoryList.map(x=>[x,0]));let checkedAge=0,checkedAdults=0,materialized=0;
 for(let i=0;i<v.rows.length;i++){const r=v.rows[i];if(r?.ordinal!==q.firstOrdinal+i)return null;let kind;
  if(!K(r.registeredCid)||r.generation!==1||!['first-batch-range-v1','append-only-tranche-v1'].includes(r.admissionSource))kind='identity-unverified';
  else{if(r.materialized===true)materialized++;
   const a=r.adultQualification;if(a?.source==='verified-c38-current-birth'&&a.worldMs===v.scope.worldMs&&typeof a.adult==='boolean'){checkedAge++;if(a.adult)checkedAdults++;else kind='underage'}else kind='age-unverified';
   if(!kind){if(r.materialized===true&&r.lifeState==='deceased')kind='deceased';else if(r.materialized===true&&r.lifeState==='incapacitated')kind='life-incapacitated';else if(r.materialized===true&&['injured','recovering'].includes(r.lifeState))kind='life-injured-or-recovering';else if(r.materialized!==true||r.lifeState!=='active')kind='life-unverified';else if(!Object.hasOwn(r,'currentOccupation')||r.currentOccupation===undefined)kind='employment-unverified';else if(r.currentOccupation!==null)kind=K(r.currentOccupation?.assignmentId)&&K(r.currentOccupation?.employerId)&&K(r.currentOccupation?.roleKey)&&N(r.currentOccupation?.sector,0,11)?'already-employed':'employment-unverified';else kind='qualification-offer-source-unavailable'}
  }counts[kind]++
 }
 return Object.values(counts).reduce((a,b)=>a+b,0)===q.count?{counts,checkedAge,checkedAdults,materialized}:null;
}
// Per-isolate guard only; the authorized supervisor must also bound global
// in-flight and requested slices. It is not a durable completion ledger.
export function createFormalPopulationReviewBatchReader({c38,populationIndexInfo,readVerifiedScope,readVerifiedOffers,verifyOfferSnapshot,now=()=>Date.now()}={}){
 const busyDistricts=new Set();let inFlight=0,tokens=3,last=now();
 const spend=()=>{const t=now();if(!Number.isFinite(t)||t<last)return false;tokens=Math.min(3,tokens+(t-last)/1000);last=t;if(tokens<1)return false;tokens--;return true};
 const invoked=new WeakMap();
 async function read(env,q,authority){
  if(authority!==formalPopulationReviewReadAuthority||!queryOk(q)||typeof readVerifiedScope!=='function'||typeof populationIndexInfo!=='function'||typeof c38?.readFormalPopIdentityBatch!=='function'||typeof c38?.verifyFormalPopIdentityBatchReceipt!=='function'||!c38.formalPopIdentityBatchAuthority)return no('internal-owner-required');
  const d=populationIndexInfo().districts.find(x=>x.district===q.originDistrict);if(!d||d.city!==q.city||q.firstOrdinal<d.ordinalFirst||q.firstOrdinal+q.count-1>d.ordinalLast)return no('district-window-mismatch');
  if(inFlight>=3||busyDistricts.has(q.originDistrict)||!spend())return no('bounded-review-busy',true);inFlight++;busyDistricts.add(q.originDistrict);
  const begin=now();try{
   const scope=await readVerifiedScope(env,q);if(!scopeOk(scope)||!same(scope,q)||scope.worldVersion<q.worldVersion||scope.worldMs<q.worldMs)return no('formal-scope-unverified');
   const planned={...q,...scope};const v=await c38.readFormalPopIdentityBatch(env,planned,c38.formalPopIdentityBatchAuthority);
   if(!v?.ok||v.contract!=='formal-pop-identity-batch-v1'||!scopeOk(v.scope)||!same(v.scope,planned)||v.scope.worldVersion<planned.worldVersion||v.scope.worldMs<planned.worldMs||v.originDistrict!==planned.originDistrict||v.firstOrdinal!==planned.firstOrdinal||v.count!==planned.count||v.writes!==0||v.actualEmploymentAdded!==0||!Array.isArray(v.rows)||v.rows.length!==planned.count)return no('identity-batch-unverified',v?.retryable===true);
   const proof=await c38.verifyFormalPopIdentityBatchReceipt(v,planned,c38.formalPopIdentityBatchAuthority);if(proof?.ok!==true||!H(proof.batchReceipt))return no('identity-receipt-unverified');
   let r,mode='identity-only-offer-source-unavailable';
   if(typeof readVerifiedOffers==='function'&&typeof verifyOfferSnapshot==='function'){
    const assessment=await evaluateFormalJobAssessmentBatch(planned,{readIdentityBatch:async()=>v,verifyIdentityBatch:(a,p)=>c38.verifyFormalPopIdentityBatchReceipt(a,p,c38.formalPopIdentityBatchAuthority),readVerifiedOffers:x=>readVerifiedOffers(env,x),verifyOfferSnapshot:(a,p)=>verifyOfferSnapshot(env,a,p)},formalJobAssessmentAuthority);
    if(!assessment?.ok)return no('actual-offer-source-unverified');
    mode='verified-identity-and-offer-assessment';r={counts:assessment.counts,checkedAge:assessment.checkedAge,checkedAdults:assessment.checkedAdults,verifiedOpportunitySlots:assessment.verifiedOpportunitySlots,qualificationReviewed:assessment.counts['eligible-to-apply']+assessment.counts['qualification-not-met'],materialized:null};
   }else{let a=summarizeIdentity(v,planned);if(!a)return no('identity-aggregate-invalid');r={...a,verifiedOpportunitySlots:null,qualificationReviewed:0}}
   // No rows, CIDs, source PN, birthday, receipt/digest, ordinal boundaries,
   // or authorization credentials leave the internal result projection.
   const result=Object.freeze({ok:true,contract:'formal-population-review-aggregate-v1',mode,observedWorldVersion:v.scope.worldVersion,identityReviewed:v.count,checkedAge:r.checkedAge,checkedAdults:r.checkedAdults,materialized:r.materialized,counts:Object.freeze({...r.counts}),qualificationReviewed:r.qualificationReviewed,verifiedOpportunitySlots:r.verifiedOpportunitySlots,elapsedMs:Math.max(0,now()-begin),actualEmploymentAdded:0,writes:0,authorizesEmployment:false,authorizesPay:false,authorizesAttendance:false});
   invoked.set(result,{planned,receipt:proof.batchReceipt,scope:v.scope,mode});return result;
  }catch{return no('formal-review-source-unavailable')}finally{inFlight--;busyDistricts.delete(q.originDistrict)}
 }
 // Owner-only, same-instance receipt; a transient read is not a durable
 // review checkpoint and cannot be used as employment/qualification proof.
 read.verify=(result,q,authority)=>{if(authority!==formalPopulationReviewReadAuthority)return null;const v=invoked.get(result);if(!v||v.planned.originDistrict!==q?.originDistrict||v.planned.firstOrdinal!==q?.firstOrdinal||v.planned.count!==q?.count||!same(v.planned,q))return null;return {ok:true,mode:v.mode,identityReviewed:result.identityReviewed,qualificationReviewed:result.qualificationReviewed,receiptId:v.receipt,scope:v.scope,readOnly:true}};
 return Object.freeze(read)
}
