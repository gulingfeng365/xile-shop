// Internal read-only qualification assessment. No appointment, application,
// wage, location, attendance, identity materialization or public endpoint.
export const formalJobAssessmentAuthority=Symbol('formal population qualification batch assessment');
const P=25000000, MAX=512, N=n=>Number.isSafeInteger(n)&&n>=0,K=s=>typeof s==='string'&&s.length>0&&s.length<=180&&s.trim()===s;
const H=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),n=>n.toString(16).padStart(2,'0')).join('');
export const assessmentOutcomes=['identity-unverified','underage','age-unverified','life-unverified','life-incapacitated','deceased','employment-unverified','already-employed','no-verified-vacancy','qualification-unverified','qualification-not-met','eligible-to-apply'];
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
export async function evaluateFormalJobAssessmentBatch(q,{readIdentityBatch,readVerifiedOffers,verifyIdentityBatch,verifyOfferSnapshot}={},authority){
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
  const digest=await H([scopeFields.map(k=>q[k]),q.campaignId,q.partitionId,q.originDistrict,q.city,q.firstOrdinal,q.count,identityProof.batchReceipt,o.receipt,counts,checkedAge,checkedAdults]);
  return {ok:true,contract:'formal-job-assessment-batch-v1',campaignId:q.campaignId,partitionId:q.partitionId,scope:Object.fromEntries(scopeFields.map(k=>[k,q[k]])),originDistrict:q.originDistrict,city:q.city,firstOrdinal:q.firstOrdinal,count:q.count,counts,checkedAge,checkedAdults,verifiedOpportunitySlots:o.available,identityBatchReceipt:identityProof.batchReceipt,offerSnapshotReceipt:o.receipt,digest,writes:0,actualEmploymentAdded:0,authorizesEmployment:false,authorizesPay:false,authorizesAttendance:false}
 }catch{return no('assessment-source-unavailable')}
}
export const formalJobAssessmentCheckpointAuthority=Symbol('isolated assessment checkpoint authority');
const get=(db,s,...a)=>db.prepare(s).bind(...a).first();
export async function storeFormalAssessmentBatch(db,r,authority){
 if(authority!==formalJobAssessmentCheckpointAuthority||r?.ok!==true||r.contract!=='formal-job-assessment-batch-v1'||r.writes!==0||r.actualEmploymentAdded!==0||!scopes(r.scope)||!interval(r)||!K(r.campaignId)||!K(r.partitionId)||!K(r.digest)||typeof db?.batch!=='function')return no('checkpoint-scope');
 try{
  if(!r.counts||Object.keys(r.counts).sort().join(',')!==assessmentOutcomes.slice().sort().join(',')||assessmentOutcomes.some(k=>!N(r.counts[k]))||assessmentOutcomes.reduce((a,k)=>a+r.counts[k],0)!==r.count||!N(r.checkedAge)||!N(r.checkedAdults)||r.checkedAdults>r.checkedAge||r.checkedAge>r.count||!N(r.verifiedOpportunitySlots)||!K(r.identityBatchReceipt)||!K(r.offerSnapshotReceipt)||r.digest!==await H([scopeFields.map(k=>r.scope[k]),r.campaignId,r.partitionId,r.originDistrict,r.city,r.firstOrdinal,r.count,r.identityBatchReceipt,r.offerSnapshotReceipt,r.counts,r.checkedAge,r.checkedAdults]))return no('checkpoint-digest');
  const key=[r.campaignId,r.partitionId,r.firstOrdinal],prior=await get(db,'SELECT digest FROM formal_assessment_batch WHERE campaign_id=? AND partition_id=? AND first_ordinal=?',...key);
  if(prior)return prior.digest===r.digest?{ok:true,replayed:true,writes:0}:no('checkpoint-replay-conflict');
  const tail=r.firstOrdinal+r.count-1,c=await get(db,'SELECT * FROM formal_assessment_partition WHERE campaign_id=? AND partition_id=?',r.campaignId,r.partitionId);
  let plan;try{plan=JSON.parse(c?.scope_json)}catch{}
  if(!c||c.next_ordinal!==r.firstOrdinal||tail>c.last_ordinal||c.origin_district!==r.originDistrict||c.city!==r.city||!scopes(plan)||!same(plan,r.scope,immutableScopeFields)||r.scope.worldVersion<c.last_world_version||r.scope.worldMs<c.last_world_ms||r.scope.worldVersion<plan.worldVersion||r.scope.worldMs<plan.worldMs)return no('checkpoint-cas');
  const payload=JSON.stringify({scope:r.scope,counts:r.counts,checkedAge:r.checkedAge,checkedAdults:r.checkedAdults,verifiedOpportunitySlots:r.verifiedOpportunitySlots,identityBatchReceipt:r.identityBatchReceipt,offerSnapshotReceipt:r.offerSnapshotReceipt});
  try{await db.batch([db.prepare('INSERT INTO formal_assessment_batch VALUES(?,?,?,?,?,?)').bind(...key,r.count,r.digest,payload),db.prepare('UPDATE formal_assessment_partition SET next_ordinal=?,processed=processed+?,last_world_version=?,last_world_ms=? WHERE campaign_id=? AND partition_id=? AND next_ordinal=?').bind(tail+1,r.count,r.scope.worldVersion,r.scope.worldMs,r.campaignId,r.partitionId,r.firstOrdinal)])}catch{}
  const now=await get(db,'SELECT digest FROM formal_assessment_batch WHERE campaign_id=? AND partition_id=? AND first_ordinal=?',...key);
  return now?.digest===r.digest?{ok:true,writes:2}:no('checkpoint-cas')
 }catch{return no('checkpoint-unavailable')}
}
