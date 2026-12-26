// Generic all-industry formal opportunity and NPC actor choice candidate.
// Exact existing employers/job pay, capacity and authority; no vacancy or
// work invented from the population model, no formal appointment or payment.
import {jobAt,towns} from '../../site/city2d-jobs.js';
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';
import {readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
export const formalJobReadAuthority=Symbol('formal opportunity read and verified domain owner');
export const formalJobActorChoiceAuthority=Symbol('actual authorized NPC controller decision only');
const nat=n=>Number.isSafeInteger(n)&&n>=0,pos=n=>nat(n)&&n>0,key=s=>typeof s==='string'&&s.length>0&&s.length<=160&&s.trim()===s;
const get=(db,s,...a)=>db.prepare(s).bind(...a).first(),all=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results,parse=s=>{try{return JSON.parse(s)}catch{return null}};
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(stable(x))))),b=>b.toString(16).padStart(2,'0')).join('');
const employerHash=async q=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([q.epochId,q.epochAt,q.firmKey])))),b=>b.toString(16).padStart(2,'0')).join('');
const denied=code=>({ok:false,code,writes:0,authorizesEmployment:false,authorizesAttendance:false,authorizesPay:false});
const valid=q=>q&&key(q.epochId)&&pos(q.epochAt)&&pos(q.worldVersion)&&nat(q.worldMs)&&q.worldMs>=q.epochAt&&pos(q.ordinal)&&q.ordinal<=25000000&&key(q.cid)&&q.generation===1&&key(q.populationReference)&&key(q.firmKey)&&/^(0|[1-9][0-9]{0,5})$/.test(q.firmKey)&&nat(q.roleIndex)&&q.roleIndex<5&&key(q.roleKey)&&(q.roleKey==='base:'+q.roleIndex||/^extra:[a-z0-9-]+$/.test(q.roleKey))&&(q.postReceipt===null||key(q.postReceipt));
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1";
const postCommand=(p,c,q,f)=>{
 if(!p||!c||c.type!=='works'||c.ordinal!==q.ordinal||c.request!==q.postReceipt||c.city!==f.city||c.roleKey!==q.roleKey||c.rangeApprovalId!==p.rangeApprovalId||c.shiftStart!==p.shiftStart||c.shiftEnd!==p.shiftEnd)return false;
 if(c.op==='municipal-post-generated')return f.sector===0&&q.firmKey===String(f.city*12)&&({'extra:registry-clerk':1,'extra:public-receptionist':1,'extra:archives-clerk':2})[q.roleKey]===q.roleIndex;
 if(c.op==='education-post-generated')return f.sector===5&&q.firmKey===String(f.city*12+5)&&p.baseRole===q.roleIndex;
 return c.op==='formal-post-generated'&&String(c.firm)===q.firmKey&&c.roleIndex===q.roleIndex&&p.baseRole===q.roleIndex;
};
async function context(db,q){
 if(!valid(q)||!db?.prepare)return null;
 const w=await get(db,`SELECT w.version,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (${epochSQL}) e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`);
 if(w?.version!==q.worldVersion||w?.worldMs!==q.worldMs||w.epochId!==q.epochId||w.epochAt!==q.epochAt)return null;
 const a=await readUnifiedGeneratedAdmission(db,q,unifiedGeneratedAdmissionAuthority),m=await readFormalPopMember(db,q,formalPopDurableAuthority);
 if(!a?.formalRangeAdmitted||!a.materializationOpen||!a.materialized||a.registeredCid!==q.cid||a.registeredGeneration!==1||a.populationReference!==q.populationReference||!m||m.sourceKind!=='generated-npc'||m.registeredCid!==q.cid||m.registeredGeneration!==1||m.current?.lifeState!=='active'||m.current?.occupation!==null||!nat(m.current.age)||m.current.age<18||m.current.age>130||m.overlayRevision!==a.overlayRevision)return null;
 const row=await get(db,"SELECT body,revision FROM society_entities WHERE kind='firms' AND entity_id=?",q.firmKey),f=parse(row?.body),job=jobAt(f,q.roleIndex);
 if(!f||!nat(f.city)||f.city>=towns.length||!nat(f.sector)||f.sector>=12||!job||!key(job.title)||!nat(job.pay)||!nat(row.revision)||row.revision>q.worldVersion||!Array.isArray(f.staff)||f.staff.length>512||f.staff.some(x=>!key(x))||new Set(f.staff).size!==f.staff.length)return null;
 const staff=await all(db,`SELECT json_extract(e.body,'$.role') role,json_extract(e.body,'$.firm') firm,e.entity_id FROM json_each(?) u LEFT JOIN society_entities e ON e.kind='people' AND e.entity_id=u.value`,JSON.stringify(f.staff));
 const rosterVerified=staff.length===f.staff.length&&staff.every(e=>e.entity_id&&nat(e.role)&&e.role<5&&String(e.firm)===q.firmKey),humanRoleOccupied=rosterVerified?staff.some(e=>e.role===q.roleIndex):null;
 const fixed=await get(db,"SELECT 1 ok FROM society_entities WHERE kind='npcs' AND entity_id=?",String(Number(q.firmKey)*5+q.roleIndex)),cash=nat(f.cash)?f.cash:null,advertised=f.open===true&&f.hiring===true&&!f.sealed;
 let post=null;
 if(q.postReceipt&&Array.isArray(f.formalPopPosts)){const rows=f.formalPopPosts.filter(x=>x.requestId===q.postReceipt&&x.ordinal===q.ordinal&&x.roleKey===q.roleKey&&x.rangeApprovalId===a.rangeApprovalId);if(rows.length===1){const p=rows[0],receipt=await get(db,'SELECT command,delta,world_ms,version FROM society_receipts WHERE actor=? AND request_id=?',p.employerUid,p.requestId),cmd=parse(receipt?.command);if(key(p.employerUid)&&key(p.siteId)&&nat(p.shiftStart)&&nat(p.shiftEnd)&&p.shiftStart<p.shiftEnd&&p.shiftEnd-p.shiftStart<=28800000&&q.worldMs<p.shiftEnd&&p.issuedAt===receipt?.world_ms&&receipt.delta===0&&pos(receipt.version)&&receipt.version<=row.revision&&postCommand(p,cmd,q,f))post=p}}
 return {a,m,f,firmRevision:row.revision,job,employerId:'formal-unit:'+await employerHash(q),advertised,rosterVerified,humanRoleOccupied,legacySlotPresent:fixed?.ok===1,cash,post};
}
const view=(q,c)=>({ok:true,scope:'formal-game-job-opportunity-v1',firmKey:q.firmKey,city:c.f.city,sector:c.f.sector,roleIndex:q.roleIndex,roleTitle:c.job.title,worldVersion:q.worldVersion,advertisedRecruitment:c.advertised,actualIndustryDemand:null,recruitmentDemandBasis:'formal-hiring-flag-only',modelHeadlineNotVacancy:true,existingHumanRoleOccupied:c.humanRoleOccupied,legacyEconomicSlotPresent:c.legacySlotPresent,explicitEmployerCapacity:pos(c.f.positions)?c.f.positions:null,postedGeneratedShiftVerified:!!c.post,wageQuote:c.job.pay,budgetCanCoverQuote:c.cash===null?null:c.cash>=c.job.pay,requiresIndependentBudgetReservation:true,actualGeneratedVacancy:null,actualOnDuty:null,authorizesEmployment:false,authorizesAttendance:false,authorizesPay:false,writes:0});
export async function readFormalJobOpportunity(db,q,authority){if(authority!==formalJobReadAuthority)return null;try{const c=await context(db,q);return c?view(q,c):null}catch{return null}}
const receiptSQL="SELECT * FROM world63_formal_job_choice_receipts WHERE epoch_id=? AND epoch_at=? AND request_id=?";
const safe=r=>({ok:true,decision:r.outcome,receiptId:r.request_id,wageQuote:r.wage_quote,actualEmployment:false,actualOnDuty:null,authorizesEmployment:false,authorizesAttendance:false,authorizesPay:false,writes:0});
const match=(p,q,c,source,receipt)=>p&&p.source===source&&p.committed===true&&p.receiptId===receipt&&p.epochId===q.epochId&&p.epochAt===q.epochAt&&p.worldVersion===q.worldVersion&&p.worldMs===q.worldMs&&p.ordinal===q.ordinal&&p.populationReference===q.populationReference&&p.cid===q.cid&&p.generation===q.generation&&p.employerId===c.employerId&&p.firmKey===q.firmKey&&p.roleKey===q.roleKey&&p.roleIndex===q.roleIndex&&p.postReceipt===q.postReceipt&&p.siteId===c.post.siteId&&p.shiftStart===c.post.shiftStart&&p.shiftEnd===c.post.shiftEnd;
export async function issueFormalJobChoice(db,q,input,readers={},authority){
 if(authority!==formalJobActorChoiceAuthority||!valid(q)||!key(q.requestId)||!input||Object.keys(input).sort().join(',')!=='budgetReceipt,choice,choiceReceipt,qualificationReceipt,worksiteReceipt'||!key(input.choiceReceipt)||!['apply','decline'].includes(input.choice)||![input.budgetReceipt,input.qualificationReceipt,input.worksiteReceipt].every(x=>x===null||key(x)))return denied('invalid-actor-choice');
 try{
  const fingerprint=await hash([q,input]),prior=await get(db,receiptSQL,q.epochId,q.epochAt,q.requestId);
  if(prior)return prior.payload_hash===fingerprint?{...safe(prior),replayed:true}:denied('job-choice-request-conflict');
  const c=await context(db,q);if(!c)return denied('actual-admitted-identity-or-employer-unverified');
  let result=input.choice==='decline'?'declined':!c.advertised?'rejected-not-advertised':!c.post?'interest-no-generated-post':!c.rosterVerified||c.humanRoleOccupied?'rejected-role-reserved':c.cash===null||c.cash<c.job.pay?'rejected-budget':null;
  if(result===null){
   const proofRequest={...q,employerId:c.employerId,siteId:c.post.siteId,shiftStart:c.post.shiftStart,shiftEnd:c.post.shiftEnd,wageQuote:c.job.pay};
   const qualification=input.qualificationReceipt&&typeof readers.readVerifiedQualification==='function'?await readers.readVerifiedQualification({...proofRequest,receiptId:input.qualificationReceipt}):null;
   if(!match(qualification,q,c,'formal-employment-eligibility',input.qualificationReceipt)||qualification.qualificationVerified!==true||qualification.available!==true||qualification.accepted!==true)result='rejected-qualification';
   else{
    const site=input.worksiteReceipt&&typeof readers.readVerifiedWorksite==='function'?await readers.readVerifiedWorksite({...proofRequest,receiptId:input.worksiteReceipt}):null;
    if(!match(site,q,c,'formal-worksite-shift-owner',input.worksiteReceipt)||site.actualSiteVerified!==true||site.legacyWindowClear!==true||site.slotReserved!==true)result='rejected-worksite';
    else{
     const budget=input.budgetReceipt&&typeof readers.readVerifiedBudget==='function'?await readers.readVerifiedBudget({...proofRequest,receiptId:input.budgetReceipt}):null;
     if(!match(budget,q,c,'formal-employer-budget-owner',input.budgetReceipt)||!nat(budget.available)||budget.available<c.job.pay||budget.observedCash!==c.cash||budget.wageQuote!==c.job.pay||budget.reserved!==true)result='rejected-budget';
     else result='candidate-selected';
    }
   }
  }
  const re=await context(db,q);if(!re||re.firmRevision!==c.firmRevision||re.m.overlayRevision!==c.m.overlayRevision||re.cash!==c.cash||re.advertised!==c.advertised||re.humanRoleOccupied!==c.humanRoleOccupied||re.post?.requestId!==c.post?.requestId)return denied('job-context-changed');
  const values=[q.epochId,q.epochAt,q.requestId,q.ordinal,q.cid,q.generation,c.m.overlayRevision,c.a.admissionSource,c.a.rangeApprovalId,q.worldVersion,q.worldMs,q.firmKey,c.firmRevision,c.f.city,c.f.sector,q.roleIndex,q.roleKey,c.employerId,c.post?.requestId??null,c.post?.siteId??null,c.post?.shiftStart??null,c.post?.shiftEnd??null,input.choiceReceipt,input.choice,result,c.job.pay,c.cash,result==='candidate-selected'?input.qualificationReceipt:null,result==='candidate-selected'?input.worksiteReceipt:null,result==='candidate-selected'?input.budgetReceipt:null,fingerprint];
  try{await db.prepare('INSERT INTO world63_formal_job_choice_receipts VALUES('+values.map(()=>'?').join(',')+')').bind(...values).run()}catch{}
  const saved=await get(db,receiptSQL,q.epochId,q.epochAt,q.requestId);return saved?.payload_hash===fingerprint?{...safe(saved),writes:1}:denied('formal-job-choice-cas-conflict');
 }catch{return denied('formal-job-source-unavailable')}
}
export async function readFormalJobChoice(db,q,authority){
 if(authority!==formalJobReadAuthority||!key(q?.requestId)||!key(q.cid)||q.generation!==1)return null;
 try{const r=await get(db,receiptSQL,q.epochId,q.epochAt,q.requestId);if(!r||r.ordinal!==q.ordinal||r.cid!==q.cid||r.generation!==q.generation)return null;const m=await readFormalPopMember(db,q,formalPopDurableAuthority);if(!m||m.registeredCid!==q.cid||m.registeredGeneration!==q.generation)return null;const c=await context(db,q);if(!c)return {...safe(r),currentlyRevalidated:false,selectionContract:null};const current=c.firmRevision===r.firm_revision&&c.m.overlayRevision===r.member_revision&&c.a.rangeApprovalId===r.admission_approval;return {...safe(r),currentlyRevalidated:current,selectionContract:current&&r.outcome==='candidate-selected'?{epochId:r.epoch_id,epochAt:r.epoch_at,worldVersion:r.world_version,ordinal:r.ordinal,cid:r.cid,generation:r.generation,firmKey:r.firm_key,employerId:r.employer_id,roleKey:r.role_key,postReceipt:r.post_receipt,siteId:r.site_id,shiftStart:r.shift_start,shiftEnd:r.shift_end,qualificationReceipt:r.qualification_receipt,worksiteReceipt:r.worksite_receipt,budgetReceipt:r.budget_receipt,requiresFreshDomainRevalidation:true}:null,authorizesPay:false}}catch{return null}
}
