// Server-internal event-driven autonomous NPC applicant. The NPC is a game
// character; its own persisted policy decision is not a user's consent.
// No credentials, appointment, attendance or payment issued here.
import {readFormalJobOpportunity,readFormalJobChoice,issueFormalJobChoice,formalJobReadAuthority,formalJobActorChoiceAuthority} from './world63-formal-job-choice-owner.mjs';
export const autonomousNpcJobAuthority=Symbol('formal NPC controller scheduling authority');
const N=x=>Number.isSafeInteger(x)&&x>=0,K=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const policy='formal-npc-job-choice-v1',no=code=>({ok:false,code,writes:0,authorizesEmployment:false,authorizesAttendance:false,authorizesPay:false});
const identity=(q,r)=>r?.source==='formal-npc-applicant-state-owner'&&r.committed===true&&K(r.receiptId)&&r.epochId===q.epochId&&r.epochAt===q.epochAt&&r.ordinal===q.ordinal&&r.cid===q.cid&&r.generation===1&&r.populationReference===q.populationReference&&r.worldVersion===q.worldVersion&&r.worldMs===q.worldMs&&N(r.age)&&r.age>=18&&r.age<=130&&r.active===true&&r.currentOccupation===null&&r.available===true&&typeof r.seekingEmployment==='boolean'&&N(r.minimumPay)&&Array.isArray(r.preferredSectors)&&r.preferredSectors.length<=12&&new Set(r.preferredSectors).size===r.preferredSectors.length&&r.preferredSectors.every(x=>N(x)&&x<12);
function qkey(q){return [q.epochId,q.epochAt,q.ordinal,q.cid,q.generation,q.populationReference,q.worldVersion,q.worldMs,q.firmKey,q.roleIndex,q.roleKey,q.postReceipt]}
function samePerson(a,b){return qkey(a).slice(0,8).every((x,i)=>x===qkey(b)[i])}
export async function runAutonomousNpcJobChoices(db,candidates,readers={},authority){
 if(authority!==autonomousNpcJobAuthority||!Array.isArray(candidates)||candidates.length<1||candidates.length>32||typeof readers.readApplicantState!=='function')return no('invalid-bounded-owner-batch');
 if(candidates.some(q=>!q||!K(q.cid)||!N(q.ordinal)||q.ordinal<1||q.ordinal>25000000||!K(q.nextRequestId??q.requestId)||q.generation!==1))return no('invalid-candidate-scope');
 const groups=new Map();for(const q of candidates){const k=JSON.stringify(qkey(q).slice(0,8));if(!groups.has(k))groups.set(k,[]);groups.get(k).push(q)}
 const outcomes=[];for(const group of groups.values()){
  const first=group[0],state=await readers.readApplicantState(first);
  if(!identity(first,state)){outcomes.push({ordinal:first.ordinal,ok:false,code:'actual-applicant-state-unverified'});continue}
  const options=[];for(const q of group){if(!samePerson(first,q))continue;const offer=await readFormalJobOpportunity(db,q,formalJobReadAuthority);if(!offer)continue;
   // No assumed qualification or preference from archived occupation/education.
   const preference=state.preferredSectors.indexOf(offer.sector),rank=preference<0?13:preference;
   const score=offer.advertisedRecruitment&&offer.wageQuote>=state.minimumPay&&offer.existingHumanRoleOccupied===false&&offer.budgetCanCoverQuote===true;
   const tie=await hash([policy,q.cid,Math.floor((q.worldMs+28800000)/86400000),q.firmKey,q.roleKey]);
   options.push({q,offer,score,rank,tie});
  }
  options.sort((a,b)=>Number(b.score)-Number(a.score)||Number(b.offer.postedGeneratedShiftVerified)-Number(a.offer.postedGeneratedShiftVerified)||a.rank-b.rank||b.offer.wageQuote-a.offer.wageQuote||a.tie.localeCompare(b.tie));
  if(!options.length){outcomes.push({ordinal:first.ordinal,ok:false,code:'no-verified-offer'});continue}
  const {q,offer,score}=options[0];const apply=state.seekingEmployment&&score;
  // This callback is an actual domain read of qualification/worksite/budget
  // receipts, never the planner or a client-supplied assertion.
  const refs=apply&&offer.postedGeneratedShiftVerified&&typeof readers.readCandidateProofReferences==='function'?await readers.readCandidateProofReferences(q):null;
  const verified=refs&&refs.epochId===q.epochId&&refs.epochAt===q.epochAt&&refs.cid===q.cid&&refs.ordinal===q.ordinal&&refs.generation===q.generation&&refs.worldVersion===q.worldVersion&&refs.postReceipt===q.postReceipt;
  const proofRefs=verified?{qualificationReceipt:K(refs.qualificationReceipt)?refs.qualificationReceipt:null,worksiteReceipt:K(refs.worksiteReceipt)?refs.worksiteReceipt:null,budgetReceipt:K(refs.budgetReceipt)?refs.budgetReceipt:null}:{qualificationReceipt:null,worksiteReceipt:null,budgetReceipt:null};
  const digest=await hash([policy,qkey(q),state.receiptId,state.age,state.seekingEmployment,state.minimumPay,state.preferredSectors,apply,proofRefs]);
  const exact={...q,requestId:'npc-job:'+digest};delete exact.nextRequestId;
  const decision=await issueFormalJobChoice(db,exact,{choice:apply?'apply':'decline',choiceReceipt:'npc-policy:'+digest,...proofRefs},readers,formalJobActorChoiceAuthority);
  const live=decision.ok&&decision.decision==='candidate-selected'?await readFormalJobChoice(db,exact,formalJobReadAuthority):null;
  outcomes.push({ordinal:q.ordinal,ok:decision.ok,decision:decision.decision??null,receiptId:decision.receiptId??null,policy,applicantStateReceipt:state.receiptId,autonomous:true,replayed:decision.replayed===true,writes:decision.writes??null,selectionContract:live?.selectionContract??null,authorizesEmployment:false,authorizesAttendance:false,authorizesPay:false,code:decision.code??null});
 }
 return {ok:true,policy,boundedCandidates:candidates.length,consideredCharacters:groups.size,outcomes,authorizesEmployment:false,authorizesAttendance:false,authorizesPay:false};
}
