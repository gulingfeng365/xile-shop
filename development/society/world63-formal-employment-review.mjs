// Server-only approval-review; no appointment, application, employment,
// qualification, wage, attendance, position, asset or population mutation.
export const formalEmploymentReviewAuthority=Symbol('formal employment review owner');
export const formalEmploymentReviewStorageAuthority=Symbol('isolated employment review storage');
const keys=['epochId','epochAt','worldVersion','worldMs','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'],immutable=keys.filter(k=>!['worldVersion','worldMs'].includes(k));
const N=n=>Number.isSafeInteger(n)&&n>=0,K=s=>typeof s==='string'&&s.length>0&&s.length<=200&&s.trim()===s,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),same=(a,b,k)=>k.every(x=>a?.[x]===b?.[x]);
const keyScope=q=>q&&K(q.epochId)&&N(q.epochAt)&&N(q.worldVersion)&&N(q.worldMs)&&q.worldMs>=q.epochAt&&H(q.manifestId)&&H(q.sourceIdentityRoot)&&H(q.allocationHash)&&H(q.baseRangePlanHash)&&(q.appendTrancheId===null||H(q.appendTrancheId)),part=q=>K(q.campaignId)&&K(q.partitionId)&&K(q.originDistrict)&&N(q.city)&&q.city<63&&N(q.firstOrdinal)&&q.firstOrdinal>0&&N(q.count)&&q.count>0&&q.count<=512&&q.firstOrdinal+q.count-1<=25000000;
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x)))),n=>n.toString(16).padStart(2,'0')).join('');
const fail=code=>({ok:false,code,actualEmploymentAdded:0,authorizesEmployment:false,authorizesPay:false,writes:0});
const sourceScope=q=>Object.fromEntries(keys.map(k=>[k,q[k]]));
const receipt=v=>v?.ok===true&&H(v.receipt)?v.receipt:null;
const proof=(v,q,kind)=>v?.ok===true&&v.contract===kind&&same(v.scope,q,keys)&&v.city===q.city&&v.originDistrict===q.originDistrict;
const issued=new WeakMap(),catalogs=new WeakMap();
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const a of Object.values(x))freeze(a);Object.freeze(x)}return x};
const categories=['identity-unknown','age-unknown','underage','life-unverified','not-active','employment-unknown','already-employed','intent-unverified','no-verified-vacancies','no-compatible-vacancy','review-proposed'];

function verifiedRoster(v,q){
 if(!proof(v,q,'formal-employer-review-roster-v1')||!Array.isArray(v.offers)||v.offers.length>512||!Array.isArray(v.budgets)||v.budgets.length>512)return null;
 const budgets=new Map(),offers=[],sites=new Map(),ids=new Set(),budgetReceipts=new Set(),offerReceipts=new Set(),worksiteReceipts=new Set();
 for(const b of v.budgets){
  if(!b||!K(b.budgetId)||!K(b.firmKey)||!K(b.employerId)||!N(b.firmRevision)||b.firmRevision>q.worldVersion||!N(b.approvedAvailable)||b.approvedAvailable>1e12||!K(b.receipt)||!K(b.source)||b.source!=='formal-current-payroll-availability-owner-v1'||b.approvedByOwner!==true||budgets.has(b.budgetId)||budgetReceipts.has(b.receipt)||[...budgets.values()].some(x=>x.employerId===b.employerId||x.firmKey===b.firmKey))return null;
  budgets.set(b.budgetId,{budgetId:b.budgetId,firmKey:b.firmKey,employerId:b.employerId,firmRevision:b.firmRevision,approvedAvailable:b.approvedAvailable,receipt:b.receipt,source:b.source,approvedByOwner:true,remaining:b.approvedAvailable});budgetReceipts.add(b.receipt)
 }
 for(const o of v.offers){
  const b=budgets.get(o?.budgetId);
  if(!o||!b||!Object.hasOwn(o,'targetOrdinal')||!Object.hasOwn(o,'targetCid')||!(o.targetOrdinal===null&&o.targetCid===null||N(o.targetOrdinal)&&o.targetOrdinal>0&&o.targetOrdinal<=25000000&&K(o.targetCid))||!K(o.offerId)||!K(o.employerId)||!K(o.firmKey)||o.employerId!==b.employerId||o.firmKey!==b.firmKey||o.firmRevision!==b.firmRevision||!N(o.sector)||o.sector>11||!K(o.roleKey)||!K(o.siteId)||!N(o.shiftStart)||!N(o.shiftEnd)||o.shiftStart<q.worldMs||o.shiftEnd<=o.shiftStart||o.slots!==1||!N(o.wageQuote)||o.wageQuote<1||o.wageQuote>b.approvedAvailable||o.actualVacancy!==true||o.authorizedRecruitment!==true||o.worksiteVerified!==true||!K(o.recruitmentReceipt)||!K(o.worksiteReceipt)||!K(o.offerReceipt)||!['verified-zero-exam','verified-professional-proof'].includes(o.qualificationKind)||(o.qualificationKind==='verified-professional-proof'&&!K(o.qualificationCode))||ids.has(o.offerId)||offerReceipts.has(o.offerReceipt)||worksiteReceipts.has(o.worksiteReceipt))return null;
  const slots=sites.get(o.siteId)??[];if(slots.some(x=>x.shiftStart<o.shiftEnd&&x.shiftEnd>o.shiftStart))return null;slots.push(o);sites.set(o.siteId,slots);ids.add(o.offerId);offerReceipts.add(o.offerReceipt);worksiteReceipts.add(o.worksiteReceipt);offers.push({targetOrdinal:o.targetOrdinal,targetCid:o.targetCid,offerId:o.offerId,budgetId:o.budgetId,employerId:o.employerId,firmKey:o.firmKey,firmRevision:o.firmRevision,sector:o.sector,roleKey:o.roleKey,siteId:o.siteId,shiftStart:o.shiftStart,shiftEnd:o.shiftEnd,wageQuote:o.wageQuote,slots:1,actualVacancy:true,authorizedRecruitment:true,worksiteVerified:true,recruitmentReceipt:o.recruitmentReceipt,worksiteReceipt:o.worksiteReceipt,offerReceipt:o.offerReceipt,qualificationKind:o.qualificationKind,qualificationCode:o.qualificationCode??null});
 }
 return {budgets,offers}
}
function verifiedIntents(v,q){
 if(!proof(v,q,'formal-applicant-intent-roster-v1')||!Array.isArray(v.intents)||v.intents.length>q.count)return null;
 const map=new Map(),seen=new Set();
 for(const t of v.intents){
  if(!t||!N(t.ordinal)||t.ordinal<q.firstOrdinal||t.ordinal>=q.firstOrdinal+q.count||!K(t.cid)||t.generation!==1||!N(t.memberRevision)||t.memberRevision<1||!K(t.receipt)||t.source!=='formal-autonomous-job-choice-intent-v1'||t.verified!==true||t.available!==true||t.seekingEmployment!==true||!N(t.minimumPay)||!Array.isArray(t.preferredSectors)||t.preferredSectors.length<1||t.preferredSectors.length>12||t.preferredSectors.some(x=>!N(x)||x>11)||new Set(t.preferredSectors).size!==t.preferredSectors.length||map.has(t.ordinal)||seen.has(t.receipt))return null;
  map.set(t.ordinal,t);seen.add(t.receipt)
 }return map
}
function qualification(row,o,q,t){
 if(o.qualificationKind==='verified-zero-exam')return 'zero-exam:'+o.offerReceipt;
 const x=row.currentQualification;
 if(x?.source!=='formal-current-role-qualification-owner-v1'||x.verified!==true||x.ordinal!==row.ordinal||x.generation!==1||x.worldVersion!==q.worldVersion||!Array.isArray(x.receipts)||x.receipts.length>64)return null;
 const exact=x.receipts.filter(r=>r?.code===o.qualificationCode&&r.result==='met'&&K(r.receiptId));return exact.length===1?exact[0].receiptId:null
}
export async function evaluateFormalEmploymentReview(q,deps,authority){
 if(authority!==formalEmploymentReviewAuthority||!keyScope(q)||!part(q)||!deps||['readIdentityBatch','verifyIdentityBatch','readVerifiedRoster','verifyRoster','readVerifiedIntents','verifyIntents'].some(k=>typeof deps[k]!=='function'))return fail('review-scope');
 try{
  const v=await deps.readIdentityBatch(q);
  if(v?.ok!==true||v.contract!=='formal-pop-identity-batch-v1'||!keyScope(v.scope)||!same(v.scope,q,immutable)||v.scope.worldVersion<q.worldVersion||v.scope.worldMs<q.worldMs||v.originDistrict!==q.originDistrict||v.firstOrdinal!==q.firstOrdinal||v.count!==q.count||v.writes!==0||v.actualEmploymentAdded!==0||!Array.isArray(v.rows)||v.rows.length!==q.count)return fail('review-identity-source');
  const ip=await deps.verifyIdentityBatch(v,q);if(ip?.ok!==true||!H(ip.batchReceipt))return fail('review-identity-proof');
  q={...q,...sourceScope(v.scope)};
  const [rv,iv]=await Promise.all([deps.readVerifiedRoster(q),deps.readVerifiedIntents(q)]),r=verifiedRoster(rv,q),intents=verifiedIntents(iv,q);
  const [rp,tp]=await Promise.all([deps.verifyRoster(rv,q),deps.verifyIntents(iv,q)]);const rosterReceipt=receipt(rp),intentReceipt=receipt(tp);if(!r||!intents||!rosterReceipt||!intentReceipt)return fail('review-owner-proof');
  const counts=Object.fromEntries(categories.map(x=>[x,0])),proposals=[],used=new Set(),cids=new Set();
  for(let i=0;i<v.rows.length;i++){
   const row=v.rows[i];if(!row||row.ordinal!==q.firstOrdinal+i)return fail('review-not-contiguous');
   let state;
   if(!K(row.registeredCid)||row.generation!==1||!['first-batch-range-v1','append-only-tranche-v1'].includes(row.admissionSource))state='identity-unknown';
   else if(cids.has(row.registeredCid))return fail('review-duplicate-identity');
   else{
    cids.add(row.registeredCid);
    const age=row.adultQualification;if(age?.source!=='verified-c38-current-birth'||age.worldMs!==q.worldMs||typeof age.adult!=='boolean')state='age-unknown';else if(!age.adult)state='underage';
    else if(row.materialized!==true||!['active','injured','recovering','incapacitated','deceased'].includes(row.lifeState))state='life-unverified';
    else if(row.lifeState!=='active')state='not-active';
    else if(!Object.hasOwn(row,'currentOccupation')||row.currentOccupation===undefined)state='employment-unknown';
    else if(row.currentOccupation!==null){const c=row.currentOccupation;state=K(c?.employerId)&&K(c?.roleKey)&&K(c?.assignmentId)&&N(c?.sector)&&c.sector<12?'already-employed':'employment-unknown'}
    else{
     const t=intents.get(row.ordinal);
     if(!t||t.cid!==row.registeredCid)state='intent-unverified';
     else if(!r.offers.length)state='no-verified-vacancies';
     else{
      let ranked=[];
      for(const o of r.offers){const b=r.budgets.get(o.budgetId),rank=t.preferredSectors.indexOf(o.sector);if(used.has(o.offerId)||o.targetOrdinal!==null&&(o.targetOrdinal!==row.ordinal||o.targetCid!==row.registeredCid)||rank<0||o.wageQuote<t.minimumPay||b.remaining<o.wageQuote)continue;const qual=qualification(row,o,q,t);if(qual)ranked.push({o,b,rank,qual})}
      ranked.sort((a,b)=>a.rank-b.rank||b.o.wageQuote-a.o.wageQuote||(a.o.offerId<b.o.offerId?-1:a.o.offerId>b.o.offerId?1:0));
      const chosen=ranked[0];if(!chosen)state='no-compatible-vacancy';
      else{
       const {o,b,qual}=chosen;used.add(o.offerId);b.remaining-=o.wageQuote;
       const item={campaignId:q.campaignId,partitionId:q.partitionId,ordinal:row.ordinal,cid:row.registeredCid,generation:1,memberRevision:t.memberRevision,admissionSource:row.admissionSource,originDistrict:q.originDistrict,city:q.city,employerId:o.employerId,firmKey:o.firmKey,firmRevision:o.firmRevision,sector:o.sector,roleKey:o.roleKey,siteId:o.siteId,offerId:o.offerId,shiftStart:o.shiftStart,shiftEnd:o.shiftEnd,wageQuote:o.wageQuote,budgetId:b.budgetId,budgetReceipt:b.receipt,offerReceipt:o.offerReceipt,recruitmentReceipt:o.recruitmentReceipt,worksiteReceipt:o.worksiteReceipt,qualificationReceipt:qual,intentReceipt:t.receipt};
       item.reviewReceipt=await digest([sourceScope(q),ip.batchReceipt,rosterReceipt,intentReceipt,item]);proposals.push(item);state='review-proposed'
      }
     }
    }
   }counts[state]++
  }
  if(Object.values(counts).reduce((a,b)=>a+b,0)!==q.count)return fail('review-conservation');
  const result={ok:true,contract:'formal-employment-review-v1',scope:sourceScope(q),campaignId:q.campaignId,partitionId:q.partitionId,originDistrict:q.originDistrict,city:q.city,firstOrdinal:q.firstOrdinal,count:q.count,identityReceipt:ip.batchReceipt,rosterReceipt,intentReceipt,counts,proposals,verifiedVacancies:r.offers.length,proposedBudget:proposals.reduce((n,x)=>n+x.wageQuote,0),actualEmploymentAdded:0,authorizesEmployment:false,authorizesPay:false,authorizesAttendance:false,writes:0};
  result.batchDigest=await digest(result);const catalog={budgets:[...r.budgets.values()].map(({remaining,...b})=>b),offers:r.offers};catalogs.set(result,freeze(catalog));freeze(result);issued.set(result,result.batchDigest);return result
 }catch{return fail('review-source-unavailable')}
}
export function summarizeEmploymentReview(r){return r?.ok===true&&issued.get(r)===r.batchDigest?{ok:true,scope:r.scope,count:r.count,counts:r.counts,verifiedVacancies:r.verifiedVacancies,reviewCandidates:r.proposals.length,proposedBudget:r.proposedBudget,actualEmploymentAdded:0,authorizesEmployment:false,authorizesPay:false,writes:0}:fail('review-unverified')}
export async function commitIsolatedEmploymentReview(db,r,authority){
 if(authority!==formalEmploymentReviewStorageAuthority||r?.ok!==true||issued.get(r)!==r.batchDigest||!H(r.batchDigest)||typeof db?.prepare!=='function')return fail('review-storage-authority');
 try{
  const catalog=catalogs.get(r);if(!catalog)return fail('review-catalog-unverified');
  const summary=JSON.stringify({catalog,scope:r.scope,originDistrict:r.originDistrict,city:r.city,counts:r.counts,identityReceipt:r.identityReceipt,rosterReceipt:r.rosterReceipt,intentReceipt:r.intentReceipt,proposedBudget:r.proposedBudget,proposals:r.proposals});
  const k=[r.campaignId,r.partitionId,r.firstOrdinal],get=(sql,...a)=>db.prepare(sql).bind(...a).first();
  try{const x=await get('INSERT INTO formal_employment_review_batch VALUES(?,?,?,?,?,?) RETURNING digest',...k,r.count,r.batchDigest,summary);if(x?.digest===r.batchDigest)return {ok:true,writes:null,batchReceipts:1,proposalReceipts:r.proposals.length,reviewOnly:true,actualEmploymentAdded:0}}catch{}
  const prior=await get('SELECT digest FROM formal_employment_review_batch WHERE campaign_id=? AND partition_id=? AND first_ordinal=?',...k);
  return prior?.digest===r.batchDigest?{ok:true,replayed:true,writes:0,reviewOnly:true,actualEmploymentAdded:0}:fail(prior?'review-replay-conflict':'review-capacity-or-budget-conflict')
 }catch{return fail('review-storage-unavailable')}
}
