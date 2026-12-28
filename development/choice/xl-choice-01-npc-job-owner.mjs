// Server-only read adapter for the existing formal autonomous NPC applicant
// state's receipt and exact original POP member / original job proofs.
// It never invokes runAutonomousNpcJobChoices (the decision writer), makes a
// new applicant or scans population, signs a lease, pays or acknowledges an event.
import {npcPopScopeKeys as scopeKeys,npcKey as key,npcNat as nat,npcSame as same,validNpcCheckpoint,readCurrentNpcPopEvent,npcAbortableReadDb} from './xl-choice-01-npc-pop-event.mjs';
import {readFormalApplicationChoice,choiceJobProjectionAuthority} from './xl-choice-01-job-application.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
import {npcChoiceReviewAuthority,reviewCoalescedNpcChoiceBatch,reviewNpcChoiceBatch} from './xl-choice-01-npc-bridge.mjs';
export const npcOriginalJobReadAuthority=Symbol('existing autonomous applicant and event owners, read only');
const prefs=x=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length>0&&Object.entries(x).every(([k,v])=>['wage','netIncome','workMs','commuteMs','commuteMetres','staticRouteMetres'].includes(k)&&nat(v)&&v<=100)&&Object.values(x).some(v=>v>0);
export async function reviewOriginalNpcJobEvents(events,{db,readOwnedEvent,readApplicantState,readCandidateScope,proofReaders,signal,alreadyCoalesced=false}={},authority){
 if(authority!==npcOriginalJobReadAuthority||!db?.prepare||[readOwnedEvent,readApplicantState,readCandidateScope].some(f=>typeof f!=='function')||!Array.isArray(events)||events.some(e=>e?.domain!=='jobs'))return {ok:false,code:'original-npc-job-read-owners-required',outcomes:[],writes:0};
 // Local to this single bounded burst; a fresh original receipt read for
 // every bridge initial/final check. No reusable cross-role cache.
 db=npcAbortableReadDb(db,signal);
 const readOwnedDecision=async e=>{
  if(signal?.aborted)return null;
  const x=await readOwnedEvent(e,{signal});if(signal?.aborted)return null;
  if(!validNpcCheckpoint(x,e)||!prefs(x.preferences))return null;
  const [member,applicant]=await Promise.all([readCurrentNpcPopEvent(db,x),readApplicantState(x.q,{signal})]);
  // The original current POP event and applicant state do not authorize
  // an application, and historic model activity is not unemployment.
  if(signal?.aborted||!member||member.current?.occupation!==null||
     applicant?.source!=='formal-npc-applicant-state-owner'||applicant.committed!==true||!key(applicant.receiptId)||!same(applicant,x.q,scopeKeys)||applicant.age!==member.current.age||
     applicant.active!==true||applicant.currentOccupation!==null||applicant.available!==true||typeof applicant.seekingEmployment!=='boolean'||!nat(applicant.minimumPay)||
     !Array.isArray(applicant.preferredSectors)||applicant.preferredSectors.length>12||new Set(applicant.preferredSectors).size!==applicant.preferredSectors.length||applicant.preferredSectors.some(k=>!nat(k)||k>=12))return null;
  return {...e,ownerVerified:true,roleKind:'npc',ownerReceipt:x.ownerReceipt,processedRevision:x.processedRevision,cooldownUntilWorldMs:x.cooldownUntilWorldMs,
   needActive:applicant.seekingEmployment===true,regionId:x.regionId,query:'original-npc-job-opportunities',preferences:x.preferences,filters:{wage:applicant.minimumPay},
   q:Object.fromEntries(scopeKeys.map(k=>[k,x.q[k]])),memberRevision:x.memberRevision,memberEventRequestId:x.memberEventRequestId,candidateScopeVersion:x.candidateScopeVersion,applicantReceipt:applicant.receiptId,preferredSectors:applicant.preferredSectors};
 };
 const createAuthorizedReader=async p=>createChoiceReader({readSnapshot:async({domain,scope,query})=>{
  if(signal?.aborted)return {authorized:false};
  const result=await readCandidateScope({q:p.q,ownerReceipt:p.ownerReceipt,applicantReceipt:p.applicantReceipt,preferredSectors:p.preferredSectors,regionId:p.regionId},{signal});
  if(signal?.aborted||result?.authorized!==true||result.complete!==true||result.version!==p.candidateScopeVersion||!same(result.q,p.q,scopeKeys)||result.ownerReceipt!==p.ownerReceipt||result.applicantReceipt!==p.applicantReceipt||
     result.regionId!==p.regionId||!Array.isArray(result.candidates)||result.candidates.length>100||result.candidates.some(r=>!same(r?.q,p.q,scopeKeys))||
     domain!=='jobs'||query!==p.query||!same(scope,p,['epochId','worldVersion','worldMs','regionId']))return {authorized:false};
  const options=[];
  for(const row of result.candidates){
   if(signal?.aborted)return {authorized:false};
   const option=await readFormalApplicationChoice({db,q:row.q,scope,proofReferences:row.proofReferences,readers:Object.fromEntries(['readVerifiedQualification','readVerifiedWorksite','readVerifiedBudget'].filter(k=>typeof proofReaders?.[k]==='function').map(k=>[k,(...args)=>signal?.aborted?null:proofReaders[k](...args,{signal})])),expiresAt:row.expiresAt},choiceJobProjectionAuthority);
   // A missing exact owner record makes the scope incomplete, not a
   // guarantee that the other candidate is the complete best option.
   if(!option)return {authorized:false};
   options.push(option);
  }
  // Unknown available terms must not be promoted by dropping unknown rows.
  // The general owner bridge requires completeness across all candidates.
  if(signal?.aborted)return {authorized:false};
  return {authorized:true,query,scope,version:result.version,complete:options.every(o=>o.availability!=='unknown'),options};
 },readCurrentOption:async()=>null},choiceReadAuthority);
 return (alreadyCoalesced?reviewNpcChoiceBatch:reviewCoalescedNpcChoiceBatch)(events,{readOwnedDecision,createAuthorizedReader,signal},npcChoiceReviewAuthority);
}
