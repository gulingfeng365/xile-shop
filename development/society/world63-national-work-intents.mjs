// Server-only. Inject trusted module namespaces at assembly, never from HTTP.
import {readClock} from './worker.mjs';
import {readNationalEmployment,readEmploymentForWorkday,nationalEmploymentReaders,nationalEmploymentAuthority as labour} from './world63-national-employment.mjs';
import {formalPopDurableAuthority,readFormalPopMember} from './world63-pop-formal-durable.mjs';
import {createFormalVacancyCertificateBridge,formalCohortVacancyAuthority} from './world63-formal-cohort-vacancy-reconciliation.mjs';
import {prepareFormalEmploymentSourceBatch,formalEmploymentSourceAuthority} from './world63-formal-employment-source-adapter.mjs';

export const nationalWorkIntentAuthority=Symbol('national partition work and life planning only');
const day=t=>Math.floor((t+28800000)/86400000);
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=200;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const flags={writes:0,dispatchAllowed:false,authorizesEmployment:false,authorizesPay:false,authorizesMovement:false,authorizesAttendance:false};
const no=code=>({ok:false,code,...flags});
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const subject=(q,m)=>({epochId:q.epochId,epochAt:q.epochAt,ordinal:m.ordinal,cid:m.registeredCid,generation:m.registeredGeneration,populationReference:m.populationReference});
const clockOk=(clock,q)=>clock?.paused===false&&nat(clock.worldMs)&&clock.worldMs>=q.worldMs&&clock.worldMs-q.worldMs<=300000&&day(clock.worldMs)===day(q.worldMs);
const safe=async fn=>{try{return await fn()}catch{return null}};

async function householdEvidence(db,mod,q,m,admission){
 const c=m.current;
 if(!key(c.homeId)||!key(c.district)||!key(c.household)||c.household.includes(':household:'))return null;
 if(admission==='first-batch-range-v1'){
  const p=subject(q,m),r=await mod?.readGeneratedNpcHousehold(db,p,mod.generatedHouseholdAuthority);
  if(!r?.formal||!r.readOnly||!r.generatedNpc||!same(r.subject,p,['ordinal','cid','generation','populationReference'])||
   r.subject.overlayRevision!==m.overlayRevision||r.current?.household?.status!=='authoritative-household-event'||
   r.current.household.householdId!==c.household||r.current.residence?.status!=='authoritative-residence-event'||
   !same(r.current.residence,c,['district','homeId']))return null;
 }else if(admission!=='append-only-tranche-v1')return null;
 // The original household reader only covers the first tranche. Both
 // tranches require independent current household and residence receipts.
 const receipts=[];
 for(const [type,fields] of [['household',['household']],['residence',['district','homeId']]]){
  const r=await db.prepare(`SELECT proof_id,next_state_json FROM society_pop_events WHERE epoch_id=? AND epoch_at=?
   AND ordinal=? AND cid=? AND generation=1 AND revision<=? AND event_type=? AND world_ms<=?
   ORDER BY revision DESC LIMIT 1`).bind(q.epochId,q.epochAt,m.ordinal,m.registeredCid,m.overlayRevision,type,q.worldMs).first();
  if(!key(r?.proof_id)||!same(JSON.parse(r.next_state_json),c,fields))return null;
  receipts.push(r.proof_id);
 }
 return {householdId:c.household,district:c.district,homeId:c.homeId,householdReceipt:receipts[0],residenceReceipt:receipts[1]};
}

const domains={
 'home-rest':['readVerifiedHome','formal-residence-household-owner'],
 'work-check-in':['readVerifiedWorkShift','formal-employment-shift-owner'],
 'school-check-in':['readVerifiedSchoolSession','formal-school-enrollment-owner'],
 'shopping-review-and-travel':['readVerifiedShoppingNeed','formal-household-shopping-budget-owner']
};
async function domainReceipt(kind,s,owners){
 const [read,source]=domains[kind]??[];
 if(!read||typeof owners[read]!=='function')return null;
 const r=await owners[read]({...s});
 return r?.committed===true&&r.source===source&&same(r,s,Object.keys(s))&&key(r.receiptId)&&key(r.siteId)?r:null;
}
function validTask(t,r,work,m){
 if(!r||t.sourceReceipt!==r.receiptId||t.target!==r.siteId||t.status!=='pending'||t.requiresFreshDomainRevalidation!==true)return false;
 if(t.kind==='home-rest')return r.currentHomeVerified===true;
 if(m.current.lifeState!=='active'||!nat(r.from)||!nat(r.to)||r.from>t.from||r.to!==t.to)return false;
 switch(t.kind){
  case 'work-check-in':return !!work&&work.attendance?.duty!=='on-duty'&&r.canSchedule===true&&same(r,work.currentOccupation,['assignmentId','roleKey','employerId']);
  case 'school-check-in':return !m.current.occupation&&r.enrollmentConfirmed===true&&key(r.enrollmentId);
  case 'shopping-review-and-travel':return r.needVerified===true&&r.budgetVerified===true&&r.quoteVerified===true&&nat(r.quotedPrice)&&nat(r.availableBudget)&&r.quotedPrice<=r.availableBudget;
  default:return false;
 }
}
// Never let a lookup race invoke the planner's INSERT branch on a live DB.
function readOnly(db){
 return {prepare(sql){
  if(!/^\s*(SELECT|WITH)\b/i.test(sql)||/\b(INSERT|UPDATE|DELETE|REPLACE|DROP|ALTER|CREATE|ATTACH|PRAGMA)\b/i.test(sql))throw Error('read-only');
  const stmt=db.prepare(sql);
  const wrap=s=>({first:()=>s.first(),all:()=>s.all(),bind:(...args)=>wrap(s.bind(...args))});
  return wrap(stmt);
 }};
}
async function existingDay(env,daily,q,m,h,work,owners,now){
 if(!h||!daily)return null;
 const p=subject(q,m),s={...p,worldVersion:q.worldVersion,worldMs:q.worldMs,memberRevision:m.overlayRevision,day:day(q.worldMs),
  district:h.district,homeId:h.homeId,householdId:h.householdId};
 const row=await env.XILE_DB.prepare(`SELECT request_id,world_ms FROM world63_formal_npc_day_plans WHERE epoch_id=? AND epoch_at=? AND ordinal=?
  AND cid=? AND generation=1 AND member_revision=? AND day_index=? AND world_version=? AND world_ms BETWEEN ? AND ? AND manifest_id=?`)
  .bind(q.epochId,q.epochAt,p.ordinal,p.cid,s.memberRevision,s.day,s.worldVersion,s.worldMs-300000,s.worldMs,q.manifestId).first();
 if(!key(row?.request_id)||!nat(row.world_ms)||day(row.world_ms)!==s.day)return null;
 // Day plans use the processed head; the verified batch clock can be
 // slightly ahead. #762 independently checks the actual head and lag.
 s.worldMs=row.world_ms;
 const replay=await daily.scheduleFormalNpcDay({...env,XILE_DB:readOnly(env.XILE_DB)},{...p,requestId:row.request_id,worldVersion:s.worldVersion,worldMs:s.worldMs},{},daily.formalDailyPlanAuthority);
 if(!replay?.ok||!replay.replayed||!replay.identitySnapshotCurrent||replay.writes!==0||replay.dispatchAllowed!==false||
  replay.planId!==row.request_id||!same(replay,s,['worldVersion','memberRevision','day'])||!Array.isArray(replay.plan?.tasks))return null;
 const home=await domainReceipt('home-rest',s,owners);
 if(home?.currentHomeVerified!==true)return null;
 const tasks=[],rejected=[];
 let end=s.worldMs;
 for(const t of replay.plan.tasks){
  if(!nat(t.from)||!nat(t.to)||t.from<end||t.to<=t.from||day(t.to-1)!==s.day)return null;
  end=t.to;
  // A prior selection never turns into a new application. Its own owner
  // must resume it. Recheck even immutable plan items against live receipts.
  const r=t.kind==='home-rest'?home:await domainReceipt(t.kind,s,owners);
  if(t.to<=now||!validTask(t,r,work,m)){rejected.push(t.kind);continue}
  tasks.push({kind:t.kind,from:t.from,to:t.to,target:t.target,sourceReceipt:t.sourceReceipt,requiresFreshDomainRevalidation:true});
 }
 return {planId:row.request_id,homeReceipt:home.receiptId,tasks,rejected};
}

// #849 reports counts, not individual decisions. Assess a one-person view
// of the original verified batch against exactly one targeted certificate.
async function assess(mod,q,batch,verify,person,cert,recheck){
 const {offer,budget}=cert;
 if(offer.targetOrdinal!==person.ordinal||offer.targetCid!==person.cid)return null;
 const row=batch.rows[person.ordinal-q.firstOrdinal];
 const single=Object.freeze({...batch,count:1,firstOrdinal:person.ordinal,rows:Object.freeze([row])});
 const request={...q,firstOrdinal:person.ordinal,count:1};
 const snapshot={ok:true,contract:'verified-formal-role-offers-v1',scope:cert.scope,city:q.city,originDistrict:q.originDistrict,
  snapshotReceipt:cert.receipt,offers:[{...offer,currentBudgetVerified:true,budgetAvailable:budget.approvedAvailable,budgetReceipt:budget.receipt}]};
 const r=await mod.evaluateFormalJobAssessmentBatch(request,{
  readIdentityBatch:()=>single,
  verifyIdentityBatch:v=>v===single&&single.rows[0]===batch.rows[person.ordinal-q.firstOrdinal]?verify(batch,q):null,
  readVerifiedOffers:()=>snapshot,verifyOfferSnapshot:v=>v===snapshot&&recheck()
 },mod.formalJobAssessmentAuthority);
 return r?.ok&&r.writes===0&&r.counts['eligible-to-apply']===1&&r.verifiedOpportunitySlots===1&&
  r.identityBatchReceipt===batch.batchReceipt&&r.offerSnapshotReceipt===cert.receipt?r.digest:null;
}

// #986 proves funding. Separate review campaigns may already have used
// this post, its site window, or the remaining budget. Keep the check
// per offer so a collision does not suppress unrelated opportunities.
async function reviewAvailable(db,q,{offer:o,budget:b}){
 const epoch=[q.epochId,q.epochAt];
 const row=await db.prepare(`SELECT 1 AS available
  WHERE NOT EXISTS(SELECT 1 FROM formal_employment_review_proposal
   WHERE epoch_id=? AND epoch_at=? AND offer_id=?)
  AND NOT EXISTS(SELECT 1 FROM formal_employment_review_proposal
   WHERE epoch_id=? AND epoch_at=? AND site_id=? AND shift_start<? AND shift_end>?)
  AND (SELECT COALESCE(SUM(wage_quote),0) FROM formal_employment_review_proposal
   WHERE epoch_id=? AND epoch_at=? AND budget_id=?)+?<=?
  AND NOT EXISTS(SELECT 1 FROM formal_employment_review_budget
   WHERE epoch_id=? AND epoch_at=? AND employer_id=? AND budget_id<>?)
  AND NOT EXISTS(SELECT 1 FROM formal_employment_review_budget
   WHERE epoch_id=? AND epoch_at=? AND firm_key=? AND budget_id<>?)
  AND NOT EXISTS(SELECT 1 FROM formal_employment_review_budget
   WHERE epoch_id=? AND epoch_at=? AND receipt=? AND budget_id<>?)
  AND NOT EXISTS(SELECT 1 FROM formal_employment_review_budget
   WHERE epoch_id=? AND epoch_at=? AND budget_id=?
   AND (employer_id,firm_key,firm_revision,receipt,cap)<>(?,?,?,?,?))`)
  .bind(...epoch,o.offerId,...epoch,o.siteId,o.shiftEnd,o.shiftStart,...epoch,o.budgetId,o.wageQuote,b.approvedAvailable,
   ...epoch,b.employerId,b.budgetId,...epoch,b.firmKey,b.budgetId,...epoch,b.receipt,b.budgetId,
   ...epoch,b.budgetId,b.employerId,b.firmKey,b.firmRevision,b.receipt,b.approvedAvailable).first();
 return row?.available===1;
}

async function vacancies(db,modules,owners,q,batch,verify,seekers,states){
 if(!seekers.length||!modules.funded||!modules.assessment||!owners.deploymentApproval)return [];
 const {funded,assessment}=modules;
 const providers=funded.createFormalFundedVacancyProviders(db,{deploymentApproval:owners.deploymentApproval},funded.formalFundedVacancyAuthority);
 const bridge=createFormalVacancyCertificateBridge(db,providers,formalCohortVacancyAuthority);
 if(!bridge)return [];
 const entries=new Map();
 const prepared=await prepareFormalEmploymentSourceBatch(db,q,{
  readIdentityBatch:()=>batch,verifyIdentityBatch:verify,readOfferCertificate:bridge.readOfferCertificate,
  async verifyOfferCertificate(cert,input){
   const recheck=async()=>await bridge.verifyOfferCertificate(cert,input)===true&&await safe(()=>reviewAvailable(db,q,cert))===true;
   if(!await recheck())return false;
   entries.set(cert.offer,{cert,recheck});return true;
  }
 },formalEmploymentSourceAuthority);
 if(!prepared?.ok)return [];
 const d=prepared.reviewDependencies,roster=await d.readVerifiedRoster(q);
 if(!(await d.verifyRoster(roster,q))?.ok)return [];
 const used=new Set(),out=[];
 for(const p of seekers){
  const state=states.get(p.ordinal);
  const rank=x=>{const i=state.preferredSectors.indexOf(x.sector);return i<0?12:i};
  const options=roster.offers.filter(o=>o.targetOrdinal===p.ordinal&&o.targetCid===p.cid&&o.wageQuote>=state.minimumPay&&o.shiftStart>q.worldMs);
  options.sort((a,b)=>rank(a)-rank(b)||b.wageQuote-a.wageQuote||a.shiftStart-b.shiftStart||a.offerId.localeCompare(b.offerId));
  for(const offer of options){
   const entry=entries.get(offer);
   if(!entry||used.has(offer.budgetId)||out.some(x=>x.offer.siteId===offer.siteId&&x.offer.shiftStart<offer.shiftEnd&&offer.shiftStart<x.offer.shiftEnd))continue;
   const a=await assess(assessment,q,batch,verify,p,entry.cert,entry.recheck);
   if(!a)continue;
   used.add(offer.budgetId);
   out.push({offer,ordinal:p.ordinal,applicantReceipt:state.receiptId,certificate:entry.cert.receipt,assessmentDigest:a,recheck:entry.recheck});
   break;
  }
 }
 return out;
}

export function createNationalWorkIntents(env,modules={},owners={},authority){
 const db=env?.XILE_DB;
 if(authority!==nationalWorkIntentAuthority||!db?.prepare)return null;
 const identity=owners.identityReaders??nationalEmploymentReaders(env);
 async function readPartition(input){
  if(!key(input?.campaignId)||!key(input.partitionId))return no('partition-scope');
  try{
   const states=new Map();
   let batch;
   const deps={
    readIdentityBatch:async q=>batch=await identity.readIdentityBatch(q),
    verifyIdentityBatch:(v,q)=>identity.verifyIdentityBatch(v,q),
    readApplicantState:async p=>{
     const r=await owners.readApplicantState?.(p);
     states.set(p.ordinal,structuredClone(r));return r;
    }
   };
   const requested=Object.freeze({...input});
   const employment=await readNationalEmployment(db,requested,deps,labour);
   if(!employment.ok)return no(employment.code);
   const q={...requested,...employment.scope},now=await readClock(env);
   if(!clockOk(now,q))return no('clock-unverified');
   const active=new Map(employment.workers.map(p=>[p.ordinal,p])),plans=[];
   for(const [i,row] of employment.rows.entries()){
    if(row.memberRevision===null)continue;
    const ordinal=row.ordinal,m=await readFormalPopMember(db,{...q,ordinal},formalPopDurableAuthority);
    if(!m||m.overlayRevision!==row.memberRevision||m.registeredCid!==batch.rows[i].registeredCid)return no('member-changed');
    const work=active.has(ordinal)?await readEmploymentForWorkday(db,active.get(ordinal),labour):null;
    if(work&&!work.ok)return no('appointment-changed');
    const household=await safe(()=>householdEvidence(db,modules.household,q,m,batch.rows[i].admissionSource));
    const daily=await safe(()=>existingDay(env,modules.daily,q,m,household,work,owners,now.worldMs));
    plans.push({ordinal,memberRevision:row.memberRevision,status:row.status,assignment:row.currentOccupation,
     attendance:row.attendance,household,daily,application:null});
   }
   const offers=await vacancies(db,modules,owners,q,batch,deps.verifyIdentityBatch,employment.seekers,states);
   for(const {ordinal,recheck,offer,...proof} of offers){
    if(!await recheck())return no('vacancy-changed');
    const p=plans.find(x=>x.ordinal===ordinal);
    p.application={...proof,kind:'review-application',offerId:offer.offerId,siteId:offer.siteId,employerId:offer.employerId,
     roleKey:offer.roleKey,wageQuote:offer.wageQuote,shiftStart:offer.shiftStart,shiftEnd:offer.shiftEnd,requiresFreshDomainRevalidation:true};
   }
   // Repeat the durable member/selection/intent checks after all external
   // owner reads. No new signed batch or replacement identity is minted.
   const prior=JSON.stringify([...states]);
   const final=await readNationalEmployment(db,q,{...deps,readIdentityBatch:()=>batch},labour);
   if(!final.ok||JSON.stringify(final.rows)!==JSON.stringify(employment.rows)||prior!==JSON.stringify([...states]))return no('partition-changed');
   const after=await readClock(env);
   if(!clockOk(after,q)||after.worldMs<now.worldMs||plans.some(p=>p.daily?.tasks.some(t=>t.to<=after.worldMs)||p.application?.shiftStart<=after.worldMs))return no('clock-changed');
   const result={scope:employment.scope,partitionId:q.partitionId,campaignId:q.campaignId,firstOrdinal:q.firstOrdinal,
    count:q.count,originDistrict:q.originDistrict,city:q.city,identityReceipt:employment.batchReceipt,plans,
    unmaterialized:q.count-plans.length};
   return {ok:true,...result,digest:await digest(result),...flags};
  }catch{return no('intent-sources-unavailable')}
 }
 return Object.freeze({readPartition});
}
