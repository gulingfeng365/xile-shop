import {readFormalJobOpportunity,formalJobReadAuthority} from '../society/world63-formal-job-choice-owner.mjs';
import {readJobChoice} from './xl-choice-01-adapters.mjs';
// Server-only projection; the existing qualification, worksite and budget
// owners supply exact posted-shift receipt references. Browser input and a
// hiring flag alone cannot establish a valid application candidate.
export const choiceJobProjectionAuthority=Symbol('original job and independent proof readers');
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical(x))))),b=>b.toString(16).padStart(2,'0')).join('');
const scopeMatch=(q,s)=>['epochId','worldVersion','worldMs'].every(k=>q?.[k]===s?.[k]);
const exact=(p,q,expected,source,receiptId)=>p?.source===source&&p.committed===true&&p.receiptId===receiptId&&
 ['epochId','epochAt','ordinal','cid','generation','populationReference','worldVersion','worldMs','firmKey','roleKey','roleIndex','postReceipt'].every(k=>p[k]===q[k])&&
 ['employerId','siteId','shiftStart','shiftEnd'].every(k=>p[k]===expected[k]);
// The original opportunity view intentionally omits posted site/window and
// employer cash. Read these exact fields only to align independent proof
// references; no display of employer finances and no new authority/ledger.
async function postedBinding(db,q){
 const result=await db.prepare(`SELECT f.revision, json_extract(f.body,'$.cash') cash,
  json_extract(p.value,'$.siteId') siteId,json_extract(p.value,'$.shiftStart') shiftStart,
  json_extract(p.value,'$.shiftEnd') shiftEnd FROM society_entities f,json_each(f.body,'$.formalPopPosts') p
  WHERE f.kind='firms' AND f.entity_id=? AND json_extract(p.value,'$.requestId')=?
  AND json_extract(p.value,'$.ordinal')=? AND json_extract(p.value,'$.roleKey')=?`).bind(q.firmKey,q.postReceipt,q.ordinal,q.roleKey).all();
 const rows=result?.results;
 return Array.isArray(rows)&&rows.length===1?rows[0]:null;
}
export async function readFormalApplicationChoice({db,q,scope,proofReferences,readers,expiresAt}={},authority){
 if(authority!==choiceJobProjectionAuthority||!scopeMatch(q,scope)||!key(scope?.regionId)||!nat(expiresAt)||expiresAt<=scope.worldMs)return null;
 try{
  const view=await readFormalJobOpportunity(db,q,formalJobReadAuthority);
  if(!view)return null;
  const id='job:'+await digest([q.firmKey,q.roleKey,q.postReceipt]);
  const versionBase=await digest([view,q.postReceipt,scope]);
  const base=readJobChoice({scope,view,version:versionBase,expiresAt});
  if(!base)return null;
  const unknown=(reason='independent-proof-required',row=base)=>({...row,id,reason});
  // These remain original advertised, posted shift and budget checks. They
  // never establish appointment or actual vacancy by themselves.
  if(view.advertisedRecruitment!==true||view.existingHumanRoleOccupied!==false||view.budgetCanCoverQuote!==true||view.postedGeneratedShiftVerified!==true)return unknown();
  const r=proofReferences;
  if(!key(q.postReceipt)||!key(r?.siteId)||!nat(r.shiftStart)||!nat(r.shiftEnd)||r.shiftEnd<=Math.max(scope.worldMs,r.shiftStart)||
     !['qualificationReceipt','worksiteReceipt','budgetReceipt'].every(k=>key(r[k]))||
     !['readVerifiedQualification','readVerifiedWorksite','readVerifiedBudget'].every(k=>typeof readers?.[k]==='function'))return unknown();
  // Match the exact existing employment owner's employer derivation.
  const binding=await postedBinding(db,q);
  if(!binding||binding.siteId!==r.siteId||binding.shiftStart!==r.shiftStart||binding.shiftEnd!==r.shiftEnd||!nat(binding.revision)||!nat(binding.cash))return unknown('posted-reference-changed');
  const employerId='formal-unit:'+await digest([q.epochId,q.epochAt,q.firmKey]),expected={employerId,siteId:r.siteId,shiftStart:r.shiftStart,shiftEnd:r.shiftEnd};
  const request={...q,...expected,wageQuote:view.wageQuote};
  const [qualification,site,budget]=await Promise.all([
   readers.readVerifiedQualification({...request,receiptId:r.qualificationReceipt}),
   readers.readVerifiedWorksite({...request,receiptId:r.worksiteReceipt}),
   readers.readVerifiedBudget({...request,receiptId:r.budgetReceipt})
  ]);
  const latest=await readFormalJobOpportunity(db,q,formalJobReadAuthority),latestBinding=await postedBinding(db,q);
  if(!latest||await digest(latest)!==await digest(view)||await digest(latestBinding)!==await digest(binding))return unknown('posted-reference-changed');
  const version=await digest([versionBase,binding,expected,qualification,site,budget]);
  const row={...base,id,version,expiresAt:Math.min(expiresAt,r.shiftEnd)};
  if(!exact(qualification,q,expected,'formal-employment-eligibility',r.qualificationReceipt)||
     !exact(site,q,expected,'formal-worksite-shift-owner',r.worksiteReceipt)||
     !exact(budget,q,expected,'formal-employer-budget-owner',r.budgetReceipt))return unknown('independent-receipt-unverified',row);
  if(qualification.qualificationVerified!==true||qualification.available!==true||qualification.accepted!==true)
   return {...row,availability:qualification.qualificationVerified===true&&qualification.accepted===false?'unavailable':'unknown',reason:'qualification-not-verified'};
  if(site.actualSiteVerified!==true||site.legacyWindowClear!==true||site.slotReserved!==true)return {...row,availability:'unknown',reason:'worksite-reservation-not-verified'};
  if(!nat(budget.available)||!nat(budget.observedCash)||budget.observedCash!==binding.cash||budget.available<view.wageQuote||budget.wageQuote!==view.wageQuote||budget.reserved!==true)
   return {...row,availability:'unknown',reason:'wage-budget-proof-changed'};
  // Only a candidate choice may be submitted; the existing owner still
  // enforces current firm cash, identity, roster, exact posted shift, proof
  // contents and original atomic guard. No employment or wage authorization.
  return {...row,availability:'available',reason:'verified-nonbinding-application-only',metrics:{...row.metrics,workMs:r.shiftEnd-r.shiftStart}};
 }catch{return null}
}
