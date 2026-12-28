// Server-only read adapter for the existing formal autonomous NPC applicant
// state's receipt and exact original POP member / original job proofs.
// It never invokes runAutonomousNpcJobChoices (the decision writer), makes a
// new applicant or scans population, signs a lease, pays or acknowledges an event.
import {readFormalPopMember,formalPopDurableAuthority} from '../society/world63-pop-formal-durable.mjs';
import {readFormalApplicationChoice,choiceJobProjectionAuthority} from './xl-choice-01-job-application.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
import {npcChoiceReviewAuthority,reviewCoalescedNpcChoiceBatch} from './xl-choice-01-npc-bridge.mjs';
export const npcOriginalJobReadAuthority=Symbol('existing autonomous applicant and event owners, read only');
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const scopeKeys=['epochId','epochAt','ordinal','cid','generation','populationReference','worldVersion','worldMs'];
const eventKeys=['eventId','actorKey','domain','trigger','epochId','worldVersion','worldMs','revision'];
const validQ=q=>key(q?.epochId)&&nat(q.epochAt)&&nat(q.ordinal)&&q.ordinal>=1&&q.ordinal<=25000000&&key(q.cid)&&q.generation===1&&key(q.populationReference)&&nat(q.worldVersion)&&nat(q.worldMs);
const prefs=x=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length>0&&Object.entries(x).every(([k,v])=>['wage','netIncome','workMs','commuteMs','commuteMetres','staticRouteMetres'].includes(k)&&nat(v)&&v<=100)&&Object.values(x).some(v=>v>0);
export async function reviewOriginalNpcJobEvents(events,{db,readOwnedEvent,readApplicantState,readCandidateScope,proofReaders}={},authority){
 if(authority!==npcOriginalJobReadAuthority||!db?.prepare||[readOwnedEvent,readApplicantState,readCandidateScope].some(f=>typeof f!=='function')||!Array.isArray(events)||events.some(e=>e?.domain!=='jobs'))return {ok:false,code:'original-npc-job-read-owners-required',outcomes:[],writes:0};
 // Local to this single bounded burst; a fresh original receipt read for
 // every bridge initial/final check. No reusable cross-role cache.
 const readOwnedDecision=async e=>{
  const x=await readOwnedEvent(e);
  if(x?.committed!==true||!same(x,e,eventKeys)||!key(x.ownerReceipt)||!validQ(x.q)||x.q.cid!==e.actorKey||!same(x.q,e,['epochId','worldVersion','worldMs'])||
     !nat(x.processedRevision)||!nat(x.cooldownUntilWorldMs)||!nat(x.memberRevision)||x.memberRevision<2||!key(x.memberEventRequestId)||!key(x.candidateScopeVersion)||!key(x.regionId)||!prefs(x.preferences))return null;
  const [member,applicant,eventReceipt]=await Promise.all([readFormalPopMember(db,x.q,formalPopDurableAuthority),readApplicantState(x.q),
   db.prepare('SELECT e.request_id,e.revision,e.world_ms FROM society_pop_events e JOIN society_pop_members m ON m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND m.ordinal=e.ordinal AND m.last_request=e.request_id AND m.revision=e.revision AND m.state_hash=e.next_state_hash AND m.last_world_ms=e.world_ms WHERE e.epoch_id=? AND e.epoch_at=? AND e.ordinal=? AND e.request_id=?').bind(x.q.epochId,x.q.epochAt,x.q.ordinal,x.memberEventRequestId).first()]);
  // The existing POP overlay event source is independently checked by the
  // original readFormalPopMember current-state digest/last receipt guard.
  // A price/change notification alone is never a POP state proof.
  if(eventReceipt?.request_id!==x.memberEventRequestId||eventReceipt.revision!==x.memberRevision||!nat(eventReceipt.world_ms)||eventReceipt.world_ms>x.q.worldMs)return null;
  // Reuse the existing applicant state's committed contract. Do not use
  // historic modeled livelihood_planning as current actual unemployment.
  if(member?.materialized!==true||member.sourceKind!=='generated-npc'||member.registeredCid!==x.q.cid||member.registeredGeneration!==1||member.populationReference!==x.q.populationReference||
     member.current?.lifeState!=='active'||member.current?.occupation!==null||member.overlayRevision!==x.memberRevision||!nat(member.current.age)||member.current.age<18||member.current.age>130||
     applicant?.source!=='formal-npc-applicant-state-owner'||applicant.committed!==true||!key(applicant.receiptId)||!same(applicant,x.q,scopeKeys)||applicant.age!==member.current.age||
     applicant.active!==true||applicant.currentOccupation!==null||applicant.available!==true||typeof applicant.seekingEmployment!=='boolean'||!nat(applicant.minimumPay)||
     !Array.isArray(applicant.preferredSectors)||applicant.preferredSectors.length>12||new Set(applicant.preferredSectors).size!==applicant.preferredSectors.length||applicant.preferredSectors.some(k=>!nat(k)||k>=12))return null;
  return {...e,ownerVerified:true,roleKind:'npc',ownerReceipt:x.ownerReceipt,processedRevision:x.processedRevision,cooldownUntilWorldMs:x.cooldownUntilWorldMs,
   needActive:applicant.seekingEmployment===true,regionId:x.regionId,query:'original-npc-job-opportunities',preferences:x.preferences,filters:{wage:applicant.minimumPay},
   q:Object.fromEntries(scopeKeys.map(k=>[k,x.q[k]])),memberRevision:x.memberRevision,memberEventRequestId:x.memberEventRequestId,candidateScopeVersion:x.candidateScopeVersion,applicantReceipt:applicant.receiptId,preferredSectors:applicant.preferredSectors};
 };
 const createAuthorizedReader=async p=>createChoiceReader({readSnapshot:async({domain,scope,query})=>{
  const result=await readCandidateScope({q:p.q,ownerReceipt:p.ownerReceipt,applicantReceipt:p.applicantReceipt,preferredSectors:p.preferredSectors,regionId:p.regionId});
  if(result?.authorized!==true||result.complete!==true||result.version!==p.candidateScopeVersion||!same(result.q,p.q,scopeKeys)||result.ownerReceipt!==p.ownerReceipt||result.applicantReceipt!==p.applicantReceipt||
     result.regionId!==p.regionId||!Array.isArray(result.candidates)||result.candidates.length>100||result.candidates.some(r=>!same(r?.q,p.q,scopeKeys))||
     domain!=='jobs'||query!==p.query||!same(scope,p,['epochId','worldVersion','worldMs','regionId']))return {authorized:false};
  const options=[];
  for(const row of result.candidates){
   const option=await readFormalApplicationChoice({db,q:row.q,scope,proofReferences:row.proofReferences,readers:proofReaders,expiresAt:row.expiresAt},choiceJobProjectionAuthority);
   // A missing exact owner record makes the scope incomplete, not a
   // guarantee that the other candidate is the complete best option.
   if(!option)return {authorized:false};
   options.push(option);
  }
  // Unknown available terms must not be promoted by dropping unknown rows.
  // The general owner bridge requires completeness across all candidates.
  return {authorized:true,query,scope,version:result.version,complete:options.every(o=>o.availability!=='unknown'),options};
 },readCurrentOption:async()=>null},choiceReadAuthority);
 return reviewCoalescedNpcChoiceBatch(events,{readOwnedDecision,createAuthorizedReader},npcChoiceReviewAuthority);
}
