const _assessment=(()=>{// Internal read-only qualification assessment. No appointment, application,
// wage, location, attendance, identity materialization or public endpoint.
const formalJobAssessmentAuthority=Symbol('formal population qualification batch assessment');
const P=25000000, MAX=512, N=n=>Number.isSafeInteger(n)&&n>=0,K=s=>typeof s==='string'&&s.length>0&&s.length<=180&&s.trim()===s;
const H=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),n=>n.toString(16).padStart(2,'0')).join('');
const assessmentOutcomes=['identity-unverified','underage','age-unverified','life-unverified','life-incapacitated','life-injured-or-recovering','deceased','employment-unverified','already-employed','no-verified-vacancy','qualification-unverified','qualification-not-met','eligible-to-apply'];
const no=code=>({ok:false,code,writes:0,actualEmploymentAdded:0,authorizesEmployment:false,authorizesPay:false});
const same=(a,b,fields)=>fields.every(k=>a?.[k]===b?.[k]);
const scopeFields=['epochId','epochAt','worldVersion','worldMs','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const immutableScopeFields=scopeFields.filter(k=>k!=='worldVersion'&&k!=='worldMs');
const scopes=q=>K(q?.epochId)&&N(q.epochAt)&&N(q.worldVersion)&&N(q.worldMs)&&q.worldMs>=q.epochAt&&K(q.manifestId)&&K(q.sourceIdentityRoot)&&K(q.allocationHash)&&K(q.baseRangePlanHash)&&(q.appendTrancheId===null||K(q.appendTrancheId));
const interval=q=>K(q?.originDistrict)&&N(q.city)&&q.city<63&&N(q.firstOrdinal)&&q.firstOrdinal>=1&&N(q.count)&&q.count>=1&&q.count<=MAX&&q.firstOrdinal+q.count-1<=P;
function offerIndex(v,q){
 if(!v||v.ok!==true||v.contract!=='verified-formal-role-offers-v1'||!same(v.scope,q,scopeFields)||v.city!==q.city||v.originDistrict!==q.originDistrict||!Array.isArray(v.offers)||v.offers.length>512||!K(v.snapshotReceipt))return null;
 const sites=new Set(),roles=new Set(),offerReceipts=new Set(),budgetReceipts=new Set();let zero=false,available=0;
 for(const x of v.offers){
  // A physical compatibility/capacity figure alone is not a vacancy.
  if(!x||x.actualVacancy!==true||x.authorizedRecruitment!==true||x.currentBudgetVerified!==true||x.worksiteVerified!==true||!K(x.employerId)||!K(x.siteId)||!K(x.roleKey)||!K(x.offerReceipt)||!K(x.budgetReceipt)||!K(x.worksiteReceipt)||!N(x.firmRevision)||x.firmRevision>q.worldVersion||!N(x.shiftStart)||!N(x.shiftEnd)||x.shiftEnd<=x.shiftStart||x.shiftStart<q.worldMs||!N(x.wageQuote)||x.wageQuote<1||!N(x.budgetAvailable)||x.budgetAvailable<x.wageQuote||!N(x.slots)||x.slots!==1||sites.has(x.siteId)||offerReceipts.has(x.offerReceipt)||budgetReceipts.has(x.budgetReceipt)||!['verified-zero-exam','verified-professional-proof'].includes(x.qualificationKind))return null;
  sites.add(x.siteId);offerReceipts.add(x.offerReceipt);budgetReceipts.add(x.budgetReceipt);available++;if(x.qualificationKind==='verified-zero-exam')zero=true;else if(K(x.qualificationCode))roles.add(x.qualificationCode);else return null
 }
 return {zero,roles,available,receipt:v.snapshotReceipt}
}
function verifiedQualifications(row,q){
 const x=row.currentQualification;
 if(x===null||x===undefined)return null;
 if(x.source!=='formal-current-role-qualification-owner-v1'||x.verified!==true||x.ordinal!==row.ordinal||x.generation!==1||x.worldVersion!==q.worldVersion||!Array.isArray(x.receipts)||x.receipts.length>64)return null;
 const codes=new Map();for(const p of x.receipts){if(!K(p?.code)||!K(p.receiptId)||codes.has(p.code)||!['met','not-met'].includes(p.result))return null;codes.set(p.code,p.result)}return codes
}
async function evaluateFormalJobAssessmentBatch(q,{readIdentityBatch,readVerifiedOffers,verifyIdentityBatch,verifyOfferSnapshot}={},authority){
 if(authority!==formalJobAssessmentAuthority||!scopes(q)||!interval(q)||!K(q.partitionId)||!K(q.campaignId)||typeof readIdentityBatch!=='function'||typeof readVerifiedOffers!=='function'||typeof verifyIdentityBatch!=='function'||typeof verifyOfferSnapshot!=='function')return no('assessment-scope');
 try{
  const planned=q,v=await readIdentityBatch(planned);
  if(!v||v.ok!==true||v.contract!=='formal-pop-identity-batch-v1'||!scopes(v.scope)||!same(v.scope,planned,immutableScopeFields)||v.scope.worldVersion<planned.worldVersion||v.scope.worldMs<planned.worldMs||v.originDistrict!==planned.originDistrict||v.firstOrdinal!==planned.firstOrdinal||v.count!==planned.count||v.writes!==0||v.actualEmploymentAdded!==0||!Array.isArray(v.rows)||v.rows.length!==planned.count)return no('identity-batch-unverified');
  const identityProof=await verifyIdentityBatch(v,planned);if(identityProof?.ok!==true||!K(identityProof.batchReceipt))return no('identity-batch-unverified');
  // Global clock/version may advance during a verified identity batch. Use
  // only that actual returned snapshot, never the planned floor as evidence.
  q={...planned,...Object.fromEntries(scopeFields.map(k=>[k,v.scope[k]]))};
  const offers=await readVerifiedOffers(q),o=offerIndex(offers,q);if(!o||!await verifyOfferSnapshot(offers,q))return no('offer-snapshot-unverified');
  const counts=Object.fromEntries(assessmentOutcomes.map(x=>[x,0]));let checkedAdults=0,checkedAge=0;
  for(let i=0;i<v.rows.length;i++){
   const row=v.rows[i];if(!row||row.ordinal!==q.firstOrdinal+i)return no('identity-batch-not-contiguous');
   let reason;
   if(!K(row.registeredCid)||row.generation!==1||!['first-batch-range-v1','append-only-tranche-v1'].includes(row.admissionSource))reason='identity-unverified';
   else{
    const age=row.adultQualification;
    if(age?.source==='verified-c38-current-birth'&&age.worldMs===q.worldMs&&typeof age.adult==='boolean'){
     checkedAge++;if(age.adult)checkedAdults++;else reason='underage'
    }else reason='age-unverified';
    if(!reason){
     if(row.materialized===true&&row.lifeState==='deceased')reason='deceased';
     else if(row.materialized===true&&row.lifeState==='incapacitated')reason='life-incapacitated';
     else if(row.materialized===true&&['injured','recovering'].includes(row.lifeState))reason='life-injured-or-recovering';
     else if(row.materialized!==true||row.lifeState!=='active')reason='life-unverified';
     else if(!Object.hasOwn(row,'currentOccupation')||row.currentOccupation===undefined)reason='employment-unverified';
     else if(row.currentOccupation!==null)reason=K(row.currentOccupation?.assignmentId)&&K(row.currentOccupation?.employerId)&&K(row.currentOccupation?.roleKey)&&N(row.currentOccupation?.sector)&&row.currentOccupation.sector<12?'already-employed':'employment-unverified';
     else if(!o.available)reason='no-verified-vacancy';
     else if(o.zero)reason='eligible-to-apply';
     else{
      const codes=verifiedQualifications(row,q);
      if(!codes)reason='qualification-unverified';
      else if([...o.roles].some(c=>codes.get(c)==='met'))reason='eligible-to-apply';
      else if([...o.roles].every(c=>codes.get(c)==='not-met'))reason='qualification-not-met';else reason='qualification-unverified'
     }
    }
   }
   counts[reason]++
  }
  const total=Object.values(counts).reduce((a,b)=>a+b,0);if(total!==q.count)return no('assessment-count-mismatch');
  // No per-person output; opportunities can match many eligible people,
  // never turn eligible count into filled slots, selections or appointments.
  const digest=await H([scopeFields.map(k=>q[k]),q.campaignId,q.partitionId,q.originDistrict,q.city,q.firstOrdinal,q.count,identityProof.batchReceipt,o.receipt,o.available,counts,checkedAge,checkedAdults]);
  return {ok:true,contract:'formal-job-assessment-batch-v1',campaignId:q.campaignId,partitionId:q.partitionId,scope:Object.fromEntries(scopeFields.map(k=>[k,q[k]])),originDistrict:q.originDistrict,city:q.city,firstOrdinal:q.firstOrdinal,count:q.count,counts,checkedAge,checkedAdults,verifiedOpportunitySlots:o.available,identityBatchReceipt:identityProof.batchReceipt,offerSnapshotReceipt:o.receipt,digest,writes:0,actualEmploymentAdded:0,authorizesEmployment:false,authorizesPay:false,authorizesAttendance:false}
 }catch{return no('assessment-source-unavailable')}
}

return {evaluateFormalJobAssessmentBatch,formalJobAssessmentAuthority}})();
const _review=(()=>{const {evaluateFormalJobAssessmentBatch,formalJobAssessmentAuthority}=_assessment;
// Server-only formal identity review adapter. Existing C38 private owner
// remains sole authority. This file does not create an HTTP route or binding,
// persist a review cursor, or write any production identity, job or financial state.
const formalPopulationReviewReadAuthority=Symbol('formal-batch-review-internal-only');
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
function createFormalPopulationReviewBatchReader({c38,populationIndexInfo,readVerifiedScope,readVerifiedScopeGroup,readVerifiedOffers,verifyOfferSnapshot,now=()=>Date.now()}={}){
 const busyDistricts=new Set();let inFlight=0,tokens=3,last=now();
 const spend=()=>{const t=now();if(!Number.isFinite(t)||t<last)return false;tokens=Math.min(3,tokens+(t-last)/1000);last=t;if(tokens<1)return false;tokens--;return true};
 const invoked=new WeakMap(),groupRequests=new WeakMap();
 async function read(env,q,authority){
  if(authority!==formalPopulationReviewReadAuthority||!queryOk(q)||typeof readVerifiedScope!=='function'||typeof populationIndexInfo!=='function'||typeof c38?.readFormalPopIdentityBatch!=='function'||typeof c38?.verifyFormalPopIdentityBatchReceipt!=='function'||!c38.formalPopIdentityBatchAuthority)return no('internal-owner-required');
  const d=populationIndexInfo().districts.find(x=>x.district===q.originDistrict);if(!d||d.city!==q.city||q.firstOrdinal<d.ordinalFirst||q.firstOrdinal+q.count-1>d.ordinalLast)return no('district-window-mismatch');
  if(inFlight>=3||busyDistricts.has(q.originDistrict)||!spend())return no('bounded-review-busy',true);inFlight++;busyDistricts.add(q.originDistrict);
  const begin=now();try{
   const group=groupRequests.get(q),scope=group?group.scope:await readVerifiedScope(env,q);if(!scopeOk(scope)||!same(scope,q)||scope.worldVersion<q.worldVersion||scope.worldMs<q.worldMs)return no('formal-scope-unverified');
   const planned={...q,...scope};const v=group?await group.join(planned):await c38.readFormalPopIdentityBatch(env,planned,c38.formalPopIdentityBatchAuthority);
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
 // Only the owner-controlled v2 mode calls this function. One fresh D1
 // scope snapshot per group, then the C38 owner performs all lane-specific
 // initial and final formal checks and one final live archive barrier.
 read.group=async(env,drafts,authority)=>{
  if(authority!==formalPopulationReviewReadAuthority||!Array.isArray(drafts)||drafts.length<2||drafts.length>3||typeof readVerifiedScopeGroup!=='function'||typeof c38?.readFormalPopIdentityBatches!=='function'||!c38.formalPopIdentityBatchAuthority)return null;
  const routeStarted=Date.now(),scopes=await readVerifiedScopeGroup(env,drafts),routeScopeMs=Math.max(0,Math.min(120000,Date.now()-routeStarted));if(!Array.isArray(scopes)||scopes.length!==drafts.length)return null;
  const qs=drafts.map((d,i)=>({...d,...scopes[i]}));if(qs.some((q,i)=>!queryOk(q)||!scopeOk(scopes[i])||!same(scopes[i],drafts[i]))||new Set(qs.map(q=>q.originDistrict)).size!==qs.length)return null;
  let stopped=false,started=false,groupTiming=null;const queued=new Map(),resolve=new Map(),gates=qs.map((_,i)=>new Promise(r=>resolve.set(i,r)));
  const abort=()=>{if(!stopped){stopped=true;for(const r of resolve.values())r(null)}};
  const join=(i,planned)=>{if(stopped)return Promise.resolve(null);if(queued.has(i)){abort();return gates[i]}queued.set(i,planned);
   if(queued.size===qs.length&&!started){started=true;const list=qs.map((_,i)=>queued.get(i));
    Promise.resolve().then(()=>c38.readFormalPopIdentityBatches(env,list,c38.formalPopIdentityBatchAuthority)).then(values=>{if(!Array.isArray(values)||values.length!==qs.length||values.some(x=>x?.ok!==true))abort();else if(!stopped){groupTiming=values.phaseTimings;for(let i=0;i<values.length;i++)resolve.get(i)(values[i])}},abort)}
   return gates[i]
  };
  for(let i=0;i<qs.length;i++)groupRequests.set(qs[i],{scope:scopes[i],join:planned=>join(i,planned)});
  try{const values=await Promise.all(qs.map(q=>Promise.resolve(read(env,q,authority)).then(v=>{if(!v?.ok)abort();return v},()=>{abort();return no('group-lane-unverified')})));
   if(stopped||!values.every(v=>v?.ok===true))return null;const phaseTimings={routeScopeMs};for(const k of ["contextClockMs","bridgeMs","localPinMs","initialScopeQueueMs","initialScopeMs","privateGroupQueueMs","privateGroupMs","privateArchiveMs","privateCatalogMs","privateTotalMs","initialCollisionQueueMs","initialCollisionMs","finalArchiveMs","finalCheckpointQueueMs","finalCheckpointMs","formalGroupTotalMs"]){const v=groupTiming?.[k];if(Number.isSafeInteger(v)&&v>=0&&v<=120000)phaseTimings[k]=v}if(typeof groupTiming?.bridgeCold==='boolean')phaseTimings.bridgeCold=groupTiming.bridgeCold;Object.defineProperty(values,'phaseTimings',{value:Object.freeze(phaseTimings),enumerable:false});return values
  }finally{for(const q of qs)groupRequests.delete(q)}
 };
 return Object.freeze(read)
}

return {formalPopulationReviewReadAuthority,createFormalPopulationReviewBatchReader}})();
const {formalPopulationReviewReadAuthority,createFormalPopulationReviewBatchReader}=_review;
// Owner-controlled, default-off inspection of explicit read-only C38 slices.
// Retains existing canonical host and XILE_OWNER_UID. No public identity rows,
// credentials, state mutations, application, appointment, or payment.
export const formalPopulationReviewInspectionFeed='occupation-population-review-inspection';
const host='https://xn--fjqs1p.shop',path='/api/world/world63/society';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',Vary:'Cookie'};
const N=(x,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=a&&x<=b,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),S=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const keys=(x,ks)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const bad=(code,status)=>Response.json({ok:false,code,writes:0,actualEmploymentAdded:0},{status,headers});
const configFields=['mode','issuedRealMs','expiresRealMs','epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId','samples'];
const immutable=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const same=(a,b)=>immutable.every(k=>a?.[k]===b?.[k]);
export function parsePopulationReviewInspection(raw,now=Date.now()){
 if(typeof raw!=='string'||raw.length>8192||!N(now))return null;try{const x=JSON.parse(raw);
 if(!keys(x,configFields)||!['owner-inspection-pop-batch-v1','owner-inspection-pop-batch-parallel-v2'].includes(x.mode)||!N(x.issuedRealMs)||!N(x.expiresRealMs)||x.issuedRealMs>now||x.expiresRealMs<=now||x.expiresRealMs-x.issuedRealMs>1800000||!S(x.epochId)||!N(x.epochAt,1)||!immutable.slice(2).every(k=>H(x[k]))||!Array.isArray(x.samples)||x.samples.length<1||x.samples.length>3)return null;
 const seen=[];for(const s of x.samples){if(!keys(s,['originDistrict','city','firstOrdinal','count'])||!S(s.originDistrict)||!N(s.city,0,62)||!N(s.firstOrdinal,1,25000000)||!N(s.count,1,512)||s.firstOrdinal+s.count-1>25000000||seen.some(r=>r.originDistrict===s.originDistrict&&r.firstOrdinal<=s.firstOrdinal+s.count-1&&r.firstOrdinal+r.count-1>=s.firstOrdinal))return null;seen.push(s)}
 if(x.mode==='owner-inspection-pop-batch-parallel-v2'&&(x.samples.length<2||new Set(x.samples.map(s=>s.originDistrict)).size!==x.samples.length))return null;
 return x}catch{return null}
}
const scopeSQL=`WITH e AS(SELECT request_id epoch_id,world_ms epoch_at FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)
 SELECT w.version worldVersion,json_extract(w.body,'$.now') processedMs,e.epoch_id epochId,e.epoch_at epochAt,p.plan_hash baseRangePlanHash,m.manifest_id manifestId,m.allocation_hash allocationHash,json_extract(m.manifest_json,'$.sourceIdentityRoot') sourceIdentityRoot,t.tranche_id appendTrancheId,s.ordinal_first ordinalFirst,s.ordinal_last ordinalLast FROM society_world w CROSS JOIN e JOIN society_pop_generated_policy p ON p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at JOIN world63_c38_allocation_manifest m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash JOIN society_pop_append_tranche_scope t ON t.c38_manifest_id=m.manifest_id AND t.old_allocation_hash=m.allocation_hash AND t.old_range_plan_hash=p.plan_hash JOIN society_pop_append_tranche_activations a ON a.tranche_id=t.tranche_id AND a.epoch_id=e.epoch_id AND a.epoch_at=e.epoch_at JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.epoch_id=?1 AND e.epoch_at=?2 AND m.manifest_id=?3 AND t.tranche_id=?4 AND s.origin_district=?5 AND ?6>=s.ordinal_first AND ?7<=s.ordinal_last AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000 AND w.version>=p.world_version AND w.version>=a.world_version AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id) AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=a.approval_id)`;
async function verifiedScope(env,q,readClock){
 try{const r=await env.XILE_DB.prepare(scopeSQL).bind(q.epochId,q.epochAt,q.manifestId,q.appendTrancheId,q.originDistrict,q.firstOrdinal,q.firstOrdinal+q.count-1).first();if(!r||!same(r,q)||!N(r.worldVersion,1)||!N(r.processedMs,r.epochAt)||r.ordinalFirst>q.firstOrdinal||r.ordinalLast<q.firstOrdinal+q.count-1)return null;const clock=await readClock(env);if(!clock||clock.paused!==false||!N(clock.worldMs,r.processedMs))return null;return {...Object.fromEntries(immutable.map(k=>[k,r[k]])),worldVersion:r.worldVersion,worldMs:clock.worldMs}}catch{return null}
}
async function verifiedScopeGroup(env,drafts,readClock){
 try{if(!Array.isArray(drafts)||drafts.length<2||drafts.length>3||typeof env?.XILE_DB?.batch!=='function')return null;
  const stmts=drafts.map(q=>env.XILE_DB.prepare(scopeSQL).bind(q.epochId,q.epochAt,q.manifestId,q.appendTrancheId,q.originDistrict,q.firstOrdinal,q.firstOrdinal+q.count-1));
  const snapshots=await env.XILE_DB.batch(stmts);if(!Array.isArray(snapshots)||snapshots.length!==drafts.length)return null;
  const rows=snapshots.map(x=>x?.results?.[0]);if(rows.some((r,i)=>!r||!same(r,drafts[i])||!N(r.worldVersion,1)||!N(r.processedMs,r.epochAt)||r.ordinalFirst>drafts[i].firstOrdinal||r.ordinalLast<drafts[i].firstOrdinal+drafts[i].count-1||r.worldVersion!==rows[0]?.worldVersion||r.processedMs!==rows[0]?.processedMs))return null;
  const clock=await readClock(env);if(!clock||clock.paused!==false||!N(clock.worldMs,rows[0].processedMs))return null;
  return rows.map(r=>({...Object.fromEntries(immutable.map(k=>[k,r[k]])),worldVersion:r.worldVersion,worldMs:clock.worldMs}));
 }catch{return null}
}
function controlPage(cfg){
 const nonce=Array.from(crypto.getRandomValues(new Uint8Array(18)),n=>n.toString(16).padStart(2,'0')).join('');
 const buttons=cfg.mode==='owner-inspection-pop-batch-parallel-v2'?'<button type="button" data-sample="all">并行核验 '+cfg.samples.length+' 个独立批片（'+cfg.samples.reduce((n,s)=>n+s.count,0)+' 人）</button>':cfg.samples.map((s,i)=>'<button type="button" data-sample="'+i+'">核验批片 '+(i+1)+'（'+s.count+' 人）</button>').join('');
 const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>正式人口批核</title><style nonce="'+nonce+'">:root{color-scheme:light dark;font:16px system-ui,sans-serif}body{max-width:48rem;margin:2rem auto;padding:0 1rem}button{display:block;margin:1rem 0;padding:.8rem 1rem;min-height:44px;width:100%;text-align:left;font:inherit}pre{white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid;padding:1rem}p{line-height:1.5}</style><h1>正式人口批核</h1><p>只核验已批准的固定批片。每个批片最多512人；并行模式仅在站长另行批准后使用，最多3个互不相交行政区批片；不会录用、发薪、改写身份或保存进度。每次只点击一个按钮，等待结果。成功后本页不再重复请求。</p><section aria-label="核验批片">'+buttons+'</section><p id="status" role="status" aria-live="polite">等待操作</p><pre id="result" aria-label="聚合结果"></pre><script nonce="'+nonce+'">"use strict";const buttons=[...document.querySelectorAll("button[data-sample]")],done=new Set(),status=document.getElementById("status"),out=document.getElementById("result");let running=false;const number=(v)=>Number.isSafeInteger(v)&&v>=0?v:null;function safeView(v){const keys=["sample","completedLanes","requestedLanes","totalWallMs","identityReviewed","checkedAge","checkedAdults","materialized","qualificationReviewed","verifiedOpportunitySlots","observedWorldVersion","elapsedMs","writes","actualEmploymentAdded"];const safe={};if(v.phaseTimings&&typeof v.phaseTimings==="object"){safe.phaseTimings={};for(const k of ["ownerGateMs","wholeRequestMs","routeScopeMs","contextClockMs","bridgeMs","localPinMs","initialScopeQueueMs","initialScopeMs","privateGroupQueueMs","privateGroupMs","privateArchiveMs","privateCatalogMs","privateTotalMs","initialCollisionQueueMs","initialCollisionMs","finalArchiveMs","finalCheckpointQueueMs","finalCheckpointMs","formalGroupTotalMs"])if(number(v.phaseTimings[k])!==null)safe.phaseTimings[k]=v.phaseTimings[k];if(typeof v.phaseTimings.bridgeCold==="boolean")safe.phaseTimings.bridgeCold=v.phaseTimings.bridgeCold}for(const k of keys){const n=number(v[k]);if(n!==null||v[k]===null)safe[k]=n}if(v.counts&&typeof v.counts==="object"){safe.counts={};for(const k of ["identity-unverified","age-unverified","underage","life-unverified","life-incapacitated","life-injured-or-recovering","deceased","employment-unverified","already-employed","qualification-offer-source-unavailable","eligible-to-apply","qualification-not-met"])if(number(v.counts[k])!==null)safe.counts[k]=v.counts[k]}return safe}function show(v){const safe=safeView(v);if(Array.isArray(v.results))safe.results=v.results.map(safeView);out.textContent=JSON.stringify(safe,null,2)}for(const b of buttons)b.addEventListener("click",async()=>{const sample=b.dataset.sample==="all"?"all":Number(b.dataset.sample);if(running||done.has(sample))return;running=true;for(const t of buttons)t.disabled=true;out.textContent="";status.textContent=sample==="all"?"正在并行核验独立批片…":"正在核验批片 "+(sample+1)+"…";try{const r=await fetch("/api/world/world63/society?feed=occupation-population-review-inspection",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json","X-Xile-Map-Mode":"national-63"},body:JSON.stringify(sample==="all"?{op:"inspect-all"}:{op:"inspect",sample})});const v=await r.json();if(r.ok&&v.ok===true&&(sample==="all"?v.contract==="formal-population-review-parallel-inspection-v2":v.sample===sample)&&v.writes===0&&v.actualEmploymentAdded===0){done.add(sample);show(v);status.textContent="核验成功（只读）"}else{if(sample==="all"||r.status===409&&v.code==="already-reviewed")done.add(sample);if(sample==="all"&&Array.isArray(v.results))show(v);status.textContent="未完成：HTTP "+r.status+"（本页不自动重试）"}}catch{if(sample==="all")done.add(sample);status.textContent="请求失败（本页不自动重试）"}finally{running=false;for(const t of buttons)t.disabled=done.has(t.dataset.sample==="all"?"all":Number(t.dataset.sample))}});</script></html>';
 return new Response(html,{status:200,headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'",'Permissions-Policy':'camera=(), microphone=(), geolocation=()'}});
}
export function createFormalPopulationReviewInspection({authorize,readClock,c38,populationIndexInfo,now=()=>Date.now(),timeoutMs=20000}={}){
 const reader=createFormalPopulationReviewBatchReader({c38,populationIndexInfo,readVerifiedScope:(env,q)=>verifiedScope(env,q,readClock),readVerifiedScopeGroup:(env,qs)=>verifiedScopeGroup(env,qs,readClock),now});
 let activeConfig=null,busy=false,parallelAttempted=false;const cache=new Set();
 return async function review(request,env){
  const requestStarted=Date.now();const cfg=parsePopulationReviewInspection(env?.WORLD63_POP_REVIEW_INSPECTION,now());if(!cfg)return bad('not-open',404);
  const u=new URL(request.url),q=u.searchParams;
  if(request.method==='GET'&&u.origin===host&&u.pathname===path&&q.get('feed')===formalPopulationReviewInspectionFeed&&q.getAll('feed').length===1&&q.get('view')==='control'&&q.getAll('view').length===1&&[...q.keys()].length===2){
   if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled'||typeof authorize!=='function'||typeof env.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID||!['same-origin','none',''].includes(request.headers.get('Sec-Fetch-Site')??'')||(request.headers.get('Origin')!==null&&request.headers.get('Origin')!==host))return bad('not-open',404);
   let uid;try{uid=await authorize(request,env)}catch{return bad('not-open',404)}if(typeof uid!=='string'||uid!==env.XILE_OWNER_UID)return bad('not-open',404);
   return controlPage(cfg)
  }
  if(u.origin!==host||u.pathname!==path||q.get('feed')!==formalPopulationReviewInspectionFeed||q.getAll('feed').length!==1||[...q.keys()].length!==1||request.method!=='POST'||request.headers.get('Origin')!==host||request.headers.get('X-Xile-Map-Mode')!=='national-63'||!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')??'')||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled')return bad('invalid-owner-request',400);
  if(typeof authorize!=='function'||typeof readClock!=='function'||typeof env.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID)return bad('owner-authority-unavailable',503);
  let uid;try{uid=await authorize(request,env)}catch{return bad('owner-authority-unavailable',503)}if(typeof uid!=='string'||uid!==env.XILE_OWNER_UID)return bad('not-authorized',403);
  let body;try{const r=request.body?.getReader();if(!r)return bad('invalid-request',400);let bytes=0,parts=[];for(;;){const v=await r.read();if(v.done)break;bytes+=v.value.length;if(bytes>128){await r.cancel();return bad('invalid-request',400)}parts.push(v.value)}let merged=new Uint8Array(bytes),off=0;for(const p of parts){merged.set(p,off);off+=p.length}body=JSON.parse(new TextDecoder().decode(merged))}catch{return bad('invalid-request',400)}
  const parallel=cfg.mode==='owner-inspection-pop-batch-parallel-v2';
  if(parallel?(!keys(body,['op'])||body.op!=='inspect-all'):(!keys(body,['op','sample'])||body.op!=='inspect'||!N(body.sample,0,cfg.samples.length-1)))return bad('invalid-sample',400);
  const configKey=JSON.stringify(cfg),s=cfg.samples[body.sample];
  if(activeConfig!==configKey){if(busy)return bad('review-busy',409);cache.clear();parallelAttempted=false;activeConfig=configKey}
  if(busy)return bad('review-busy',409);
  // All replay responses are aggregate only and require current same active
  // scope again. A revoked archive cannot be replayed from this cache.
  const ownerGateMs=Math.max(0,Math.min(120000,Date.now()-requestStarted));busy=true;const job=(async()=>{
   if(parallel){
    // One authorized operation per explicit v2 config, up to three independent
    // districts. No durable replay or reauthorization; root controls global
    // concurrency. Each lane verifies its current scope and archival proof.
    if(parallelAttempted)return bad('already-reviewed',409);
    parallelAttempted=true;const started=now();
    const drafts=cfg.samples.map((s,i)=>({...Object.fromEntries(immutable.map(k=>[k,cfg[k]])),...s,campaignId:'owner-pop-inspection-parallel',partitionId:'sample-'+i}));
    if(!parsePopulationReviewInspection(env.WORLD63_POP_REVIEW_INSPECTION,now())||activeConfig!==configKey)return bad('not-open',404);
    const group=await reader.group(env,drafts,formalPopulationReviewReadAuthority),values=group??drafts.map(()=>null);
    if(!parsePopulationReviewInspection(env.WORLD63_POP_REVIEW_INSPECTION,now())||activeConfig!==configKey)return bad('not-open',404);
    const results=values.map((v,sample)=>v?.ok===true?{ok:true,sample,identityReviewed:v.identityReviewed,checkedAge:v.checkedAge,checkedAdults:v.checkedAdults,materialized:v.materialized,counts:v.counts,qualificationReviewed:v.qualificationReviewed,verifiedOpportunitySlots:v.verifiedOpportunitySlots,observedWorldVersion:v.observedWorldVersion,elapsedMs:v.elapsedMs,writes:0,actualEmploymentAdded:0}:{ok:false,sample,code:v?.retryable?'review-retryable':'review-unverified',identityReviewed:0,writes:0,actualEmploymentAdded:0});
    const complete=results.filter(x=>x.ok===true),ok=complete.length===cfg.samples.length;
    const sum=k=>complete.reduce((n,x)=>n+(Number.isSafeInteger(x[k])?x[k]:0),0),counts={};for(const x of complete)for(const [k,v]of Object.entries(x.counts))counts[k]=(counts[k]||0)+v;
    return Response.json({ok,contract:'formal-population-review-parallel-inspection-v2',code:ok?'reviewed':'review-incomplete',requestedLanes:cfg.samples.length,completedLanes:complete.length,identityReviewed:sum('identityReviewed'),checkedAge:sum('checkedAge'),checkedAdults:sum('checkedAdults'),materialized:sum('materialized'),qualificationReviewed:sum('qualificationReviewed'),counts,results,totalWallMs:Math.max(0,now()-started),sameWorldSnapshot:false,phaseTimings:ok?Object.freeze({...group?.phaseTimings,ownerGateMs,wholeRequestMs:Math.max(0,Math.min(120000,Date.now()-requestStarted))}):null,verifiedOpportunitySlots:null,writes:0,actualEmploymentAdded:0,authorizesPay:false},{status:ok?200:409,headers});
   }
   const draft={...Object.fromEntries(immutable.map(k=>[k,cfg[k]])),...s};
   const scope=await verifiedScope(env,draft,readClock);if(!scope)return bad('scope-unverified',409);
   if(!parsePopulationReviewInspection(env.WORLD63_POP_REVIEW_INSPECTION,now())||activeConfig!==configKey)return bad('not-open',404);
   // Do not expose cached evidence after possible private archive revocation.
   // Duplicate inspection is rejected without another identity RPC.
   if(cache.has(body.sample))return bad('already-reviewed',409);
   const planned={...scope,...s,campaignId:'owner-pop-inspection',partitionId:'sample-'+body.sample};
   const r=await reader(env,planned,formalPopulationReviewReadAuthority);if(!r?.ok)return bad(r?.retryable?'review-retryable':'review-unverified',r?.retryable?503:409);
   if(!parsePopulationReviewInspection(env.WORLD63_POP_REVIEW_INSPECTION,now())||activeConfig!==configKey)return bad('not-open',404);
   const result={ok:true,contract:'formal-population-review-inspection-v1',sample:body.sample,mode:r.mode,identityReviewed:r.identityReviewed,checkedAge:r.checkedAge,checkedAdults:r.checkedAdults,materialized:r.materialized,counts:r.counts,qualificationReviewed:r.qualificationReviewed,verifiedOpportunitySlots:r.verifiedOpportunitySlots,observedWorldVersion:r.observedWorldVersion,elapsedMs:r.elapsedMs,replayed:false,remoteReadPerformed:true,writes:0,actualEmploymentAdded:0,authorizesPay:false};
   cache.add(body.sample);return Response.json(result,{headers});
  })().catch(()=>bad('review-unavailable',503)).finally(()=>{busy=false});
  // If the caller times out, keep the in-process job busy until it resolves;
  // do not create a second RPC while the first may still be active.
  let timer;try{return await Promise.race([job,new Promise(resolve=>{timer=setTimeout(()=>resolve(bad('review-timeout',504)),timeoutMs)})])}finally{clearTimeout(timer)}
 }
}
