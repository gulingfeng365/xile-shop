// Read-only formal employment evidence and autonomous NPC review intent.
// Existing employer owner is still the only source of actual role/site/budget
// authorization. No job, payroll, life, profile, preference or intent writes.
import {readFormalJobOpportunity,formalJobReadAuthority} from './world63-formal-job-choice-owner.mjs';
import {readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
export const formalEmploymentSourceAuthority=Symbol('formal employment source review adapter');
const K=s=>typeof s==='string'&&s.length>0&&s.length<=200&&s.trim()===s,N=n=>Number.isSafeInteger(n)&&n>=0,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const keys=['epochId','epochAt','worldVersion','worldMs','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'],immutable=keys.filter(k=>!['worldVersion','worldMs'].includes(k)),same=(a,b,k)=>k.every(x=>a?.[x]===b?.[x]),sc=q=>Object.fromEntries(keys.map(k=>[k,q[k]]));
const scope=q=>q&&K(q.epochId)&&N(q.epochAt)&&N(q.worldVersion)&&N(q.worldMs)&&H(q.manifestId)&&H(q.sourceIdentityRoot)&&H(q.allocationHash)&&H(q.baseRangePlanHash)&&(q.appendTrancheId===null||H(q.appendTrancheId));
const natPart=q=>K(q.originDistrict)&&N(q.city)&&q.city<63&&N(q.firstOrdinal)&&q.firstOrdinal>0&&N(q.count)&&q.count>0&&q.count<=512&&q.firstOrdinal+q.count-1<=25000000;
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x)))),n=>n.toString(16).padStart(2,'0')).join('');
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
const no=code=>({ok:false,code,writes:0,actualEmploymentAdded:0,authorizesEmployment:false,authorizesPay:false});
const first=(db,s,...a)=>db.prepare(s).bind(...a).first(),all=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results;
const epochSql="SELECT request_id epoch_id,world_ms epoch_at FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const headSql=`SELECT w.version,json_extract(w.body,'$.now') now,e.epoch_id,e.epoch_at FROM society_world w CROSS JOIN (${epochSql}) e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
// Nationwide aggregate only; no real player identifiers, NPC CIDs or raw
// records. Counts describe known owner posts, not all economic vacancies.
export async function readFormalEmployerEvidence(db,authority){
 if(authority!==formalEmploymentSourceAuthority||!db?.prepare)return no('employer-evidence-authority');
 try{
  const r=await first(db,`WITH w AS (${headSql}), firms AS (SELECT entity_id,revision,body FROM society_entities WHERE kind='firms'),
 posts AS (SELECT f.entity_id,f.revision,j.value p FROM firms f,json_each(f.body,'$.formalPopPosts') j),
 posted AS (SELECT p.*,r.version receipt_version,r.delta receipt_delta,r.command receipt_command FROM posts p LEFT JOIN society_receipts r ON r.actor=json_extract(p.p,'$.employerUid') AND r.request_id=json_extract(p.p,'$.requestId')),
 selected AS (SELECT c.* FROM world63_formal_job_choice_receipts c JOIN w ON c.epoch_id=w.epoch_id AND c.epoch_at=w.epoch_at WHERE c.outcome='candidate-selected'),
 pop AS(SELECT m.source_kind,m.current_json FROM society_pop_members m JOIN w ON m.epoch_id=w.epoch_id AND m.epoch_at=w.epoch_at)
 SELECT w.version,w.now,w.epoch_id,w.epoch_at,
 (SELECT COUNT(*) FROM firms) firms,
 (SELECT COUNT(*) FROM firms WHERE json_extract(body,'$.open')=1 AND json_extract(body,'$.hiring')=1 AND COALESCE(json_extract(body,'$.sealed'),0)=0) hiringFlags,
 (SELECT COUNT(*) FROM firms WHERE json_type(body,'$.owner')='null') systemUnits,
 (SELECT COUNT(*) FROM firms WHERE json_array_length(body,'$.staff')>0) humanStaffUnits,
 (SELECT COUNT(*) FROM posts) recordedPosts,
 (SELECT COUNT(*) FROM posted WHERE receipt_delta=0 AND receipt_version<=revision AND json_valid(receipt_command) AND json_extract(receipt_command,'$.request')=json_extract(p,'$.requestId')) receiptBackedPosts,
 (SELECT COUNT(*) FROM posted WHERE json_extract(p,'$.shiftStart')>=w.now AND json_extract(p,'$.shiftEnd')>json_extract(p,'$.shiftStart')) futurePosts,
 (SELECT COUNT(*) FROM posted WHERE json_extract(p,'$.budgetPlan.kind')='conditional-entry-earmark-no-wage-claim') conditionalNoWageEarmarks,
 (SELECT COUNT(*) FROM posted p WHERE EXISTS(SELECT 1 FROM selected c WHERE c.post_receipt=json_extract(p.p,'$.requestId') AND c.ordinal=json_extract(p.p,'$.ordinal'))) selectedPosts,
 (SELECT COUNT(*) FROM posted p WHERE EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=w.epoch_id AND m.epoch_at=w.epoch_at AND m.ordinal=json_extract(p.p,'$.ordinal') AND json_extract(m.current_json,'$.occupation.assignmentId') IS NOT NULL)) assignedPosts,
 (SELECT COUNT(*) FROM selected WHERE epoch_id=w.epoch_id AND epoch_at=w.epoch_at) actorChoiceReceipts,
 (SELECT COUNT(*) FROM world63_formal_entry_actor_decisions WHERE epoch_id=w.epoch_id AND epoch_at=w.epoch_at) entryActorDecisions,
 (SELECT COUNT(*) FROM pop WHERE source_kind='generated-npc') materializedGenerated,
 (SELECT COUNT(*) FROM pop WHERE source_kind='generated-npc' AND json_extract(current_json,'$.lifeState')='active' AND json_type(current_json,'$.occupation')='null') activeGeneratedNoOccupation
 FROM w`);
  if(!r||!N(r.version)||!N(r.now))return no('employer-world-unavailable');
  return {ok:true,worldVersion:r.version,worldMs:r.now,epochId:r.epoch_id,epochAt:r.epoch_at,units:r.firms,hiringFlags:r.hiringFlags,systemUnits:r.systemUnits,humanStaffUnits:r.humanStaffUnits,recordedPosts:r.recordedPosts,receiptBackedPosts:r.receiptBackedPosts,futurePosts:r.futurePosts,conditionalNoWageEarmarks:r.conditionalNoWageEarmarks,selectedPosts:r.selectedPosts,assignedPosts:r.assignedPosts,actorChoiceReceipts:r.actorChoiceReceipts,entryActorDecisions:r.entryActorDecisions,materializedGenerated:r.materializedGenerated,activeGeneratedNoOccupation:r.activeGeneratedNoOccupation,actualEconomicVacancies:null,approvedPayrollBudget:null,actualCurrentQualifications:null,coverage:'existing-formal-records-only',actualEmploymentAdded:0,writes:0,authorizesEmployment:false,authorizesPay:false};
 }catch{return no('employer-evidence-source-unavailable')}
}
const privatePostsSql=`WITH w AS (${headSql}), p AS(SELECT f.entity_id firm_key,f.revision firm_revision,json_extract(f.body,'$.sector') sector,json_extract(f.body,'$.city') city,j.value post
 FROM society_entities f,json_each(f.body,'$.formalPopPosts') j
 WHERE f.kind='firms' AND json_extract(f.body,'$.city')=? AND json_extract(j.value,'$.ordinal') BETWEEN ? AND ?)
 SELECT w.version,w.now,p.*,r.command command,r.delta delta,r.version receipt_version,r.world_ms issued_world_ms,
 EXISTS(SELECT 1 FROM world63_formal_job_choice_receipts c WHERE c.epoch_id=w.epoch_id AND c.epoch_at=w.epoch_at AND c.outcome='candidate-selected' AND (c.ordinal=json_extract(p.post,'$.ordinal') OR c.post_receipt=json_extract(p.post,'$.requestId'))) selected
 FROM w CROSS JOIN p LEFT JOIN society_receipts r ON r.actor=json_extract(p.post,'$.employerUid') AND r.request_id=json_extract(p.post,'$.requestId')
 WHERE w.epoch_id=? AND w.epoch_at=? AND w.version=? AND w.now=? ORDER BY p.firm_key,p.post LIMIT 513`;
const pjson=x=>{try{return JSON.parse(x)}catch{return null}};
function adultActive(r,q){return r?.generation===1&&K(r.registeredCid)&&r.materialized===true&&r.lifeState==='active'&&r.currentOccupation===null&&r.adultQualification?.source==='verified-c38-current-birth'&&r.adultQualification?.adult===true&&r.adultQualification?.worldMs===q.worldMs}
function verifiedOpportunity(o,q,p,row,role){
 return o?.ok===true&&o.scope==='formal-game-job-opportunity-v1'&&o.worldVersion===q.worldVersion&&o.firmKey===row.firm_key&&o.city===q.city&&o.sector===row.sector&&o.roleIndex===role&&o.advertisedRecruitment===true&&o.postedGeneratedShiftVerified===true&&o.existingHumanRoleOccupied===false&&o.budgetCanCoverQuote===true&&N(o.wageQuote)&&o.wageQuote>0
}
function validateCertificate(c,q,p,row,person,op,expectedEmployer){
 const o=c?.offer,b=c?.budget;
 // Existing owner posts are reserved for particular generated identity.
 // A conditional earmark or visible cash balance is NOT a payroll grant.
 return c?.ok===true&&c.source==='formal-existing-employer-vacancy-owner-certificate-v1'&&c.verified===true&&same(c.scope,q,keys)&&K(c.receipt)&&o&&b&&o.offerId===p.requestId&&o.targetOrdinal===person.ordinal&&o.targetCid===person.registeredCid&&o.employerId===expectedEmployer&&o.firmKey===row.firm_key&&o.firmRevision===row.firm_revision&&o.sector===row.sector&&o.roleKey===p.roleKey&&o.siteId===p.siteId&&o.shiftStart===p.shiftStart&&o.shiftEnd===p.shiftEnd&&o.wageQuote===op.wageQuote&&o.slots===1&&o.actualVacancy===true&&o.authorizedRecruitment===true&&o.worksiteVerified===true&&K(o.recruitmentReceipt)&&K(o.offerReceipt)&&K(o.worksiteReceipt)&&['verified-zero-exam','verified-professional-proof'].includes(o.qualificationKind)&&b.source==='formal-current-payroll-availability-owner-v1'&&b.approvedByOwner===true&&b.firmKey===row.firm_key&&b.firmRevision===row.firm_revision&&b.employerId===o.employerId&&b.budgetId===o.budgetId&&N(b.approvedAvailable)&&b.approvedAvailable>=o.wageQuote&&K(b.receipt)
}
/**
 * Create a bounded source adapter bound to ONE canonical identity batch.
 * It returns a read-only policy-evaluated intent for an autonomous game NPC
 * only after a genuine available target-post certificate is verified.
 * No invented personal preference: willing sectors and review minimum are
 * explicitly controller defaults derived from the actual eligible offers.
 * No persisted actor choice/consent is claimed; actual owner must still
 * create its normal approved decision/choice using current state.
 */
export async function prepareFormalEmploymentSourceBatch(db,q,deps,authority){
 if(authority!==formalEmploymentSourceAuthority||!scope(q)||!natPart(q)||!db?.prepare||typeof deps?.readIdentityBatch!=='function'||typeof deps?.verifyIdentityBatch!=='function')return no('source-adapter-scope');
 try{
  const v=await deps.readIdentityBatch(q),ip=await deps.verifyIdentityBatch(v,q);
  if(v?.ok!==true||v.contract!=='formal-pop-identity-batch-v1'||!scope(v.scope)||!same(v.scope,q,immutable)||v.scope.worldVersion<q.worldVersion||v.scope.worldMs<q.worldMs||v.originDistrict!==q.originDistrict||v.firstOrdinal!==q.firstOrdinal||v.count!==q.count||v.rows?.length!==q.count||v.writes!==0||v.actualEmploymentAdded!==0||ip?.ok!==true||!H(ip.batchReceipt))return no('source-adapter-identity');
  q={...q,...sc(v.scope)};const rows=new Map();for(let i=0;i<v.rows.length;i++){const row=v.rows[i];if(row.ordinal!==q.firstOrdinal+i)return no('source-adapter-contiguity');rows.set(row.ordinal,row)}
  const h=await first(db,headSql);
  if(!h||h.epoch_id!==q.epochId||h.epoch_at!==q.epochAt||h.version!==q.worldVersion||!N(h.now)||h.now>q.worldMs||q.worldMs-h.now>300000)return no('source-adapter-current-snapshot');
  const posts=await all(db,privatePostsSql,q.city,q.firstOrdinal,q.firstOrdinal+q.count-1,q.epochId,q.epochAt,q.worldVersion,h.now);
  if(!Array.isArray(posts)||posts.length>512)return no('source-adapter-current-snapshot');
  const offers=[],budgets=new Map(),certs=[],stats={recordedTargetPosts:posts.length,alreadySelected:0,ineligibleIdentity:0,roleUnverified:0,ownerCertificateUnavailable:0,verifiedOffers:0},qualIntents=new Map(),readOpportunity=deps.readVerifiedOpportunity??((x)=>readFormalJobOpportunity(db,x,formalJobReadAuthority)),readMember=deps.readVerifiedMember??((x)=>readFormalPopMember(db,x,formalPopDurableAuthority));
  for(const row of posts){
   const p=pjson(row.post),person=rows.get(p?.ordinal),command=pjson(row.command);
   if(row.selected===1){stats.alreadySelected++;continue}
   if(!adultActive(person,q)){stats.ineligibleIdentity++;continue}
   // Actual posting and receipt, scope, window and role map are all mandatory.
   const role=p?.baseRole;if(!p||!command||!K(p.requestId)||!K(p.siteId)||!K(p.roleKey)||!N(p.shiftStart)||p.shiftStart<q.worldMs||!N(p.shiftEnd)||p.shiftEnd<=p.shiftStart||!N(role)||role>4||command.request!==p.requestId||row.delta!==0||p.issuedAt!==row.issued_world_ms||!N(row.receipt_version)||row.receipt_version>row.firm_revision||!K(p.rangeApprovalId)){stats.roleUnverified++;continue}
   const populationReference='world63-pop-index-v1:'+q.epochId+':'+q.epochAt+':'+String(person.ordinal).padStart(8,'0'),request={...q,worldMs:h.now,ordinal:person.ordinal,cid:person.registeredCid,generation:1,populationReference,firmKey:row.firm_key,roleIndex:role,roleKey:p.roleKey,postReceipt:p.requestId};
   const op=await readOpportunity(request);if(!verifiedOpportunity(op,q,p,row,role)){stats.roleUnverified++;continue}
   if(typeof deps.readOfferCertificate!=='function'||typeof deps.verifyOfferCertificate!=='function'){stats.ownerCertificateUnavailable++;continue}
   const employerId='formal-unit:'+await hash([q.epochId,q.epochAt,row.firm_key]);const cert=await deps.readOfferCertificate({scope:sc(q),request,post:p,opportunity:op});if(!validateCertificate(cert,q,p,row,person,op,employerId)||await deps.verifyOfferCertificate(cert,{scope:sc(q),request,post:p,opportunity:op})!==true){stats.ownerCertificateUnavailable++;continue}
   // Bind actual current member revision and source, not a client/model guess.
   const m=await readMember(request);if(!m||m.sourceKind!=='generated-npc'||m.materialized!==true||m.registeredCid!==person.registeredCid||m.registeredGeneration!==1||!N(m.overlayRevision)||m.overlayRevision<1||m.current?.lifeState!=='active'||m.current?.occupation!==null){stats.ineligibleIdentity++;continue}
   const old=budgets.get(cert.budget.budgetId);if(old&&canonical(old)!==canonical(cert.budget))return no('source-adapter-budget-conflict');
   budgets.set(cert.budget.budgetId,cert.budget);offers.push(cert.offer);certs.push(cert.receipt);stats.verifiedOffers++;
   const key=person.ordinal,cur=qualIntents.get(key)??{person,m,offers:[],certs:[]};if(cur.m.overlayRevision!==m.overlayRevision)return no('source-adapter-member-conflict');
   // Professional qualification remains unknown unless the existing identity
   // reader actually supplies a matching role qualification proof.
   if(cert.offer.qualificationKind==='verified-zero-exam'||person.currentQualification?.source==='formal-current-role-qualification-owner-v1'&&person.currentQualification.verified===true&&person.currentQualification.ordinal===person.ordinal&&person.currentQualification.generation===1&&person.currentQualification.worldVersion===q.worldVersion&&person.currentQualification.receipts?.some(x=>x.code===cert.offer.qualificationCode&&x.result==='met'&&K(x.receiptId))){cur.offers.push(cert.offer);cur.certs.push(cert.receipt)}
   qualIntents.set(key,cur);
  }
  const intents=[];for(const {person,m,offers:available,certs:accepted} of qualIntents.values()){
   if(!available.length)continue;
   const preferredSectors=[...new Set(available.map(o=>o.sector))].sort((a,b)=>a-b),minimumPay=Math.min(...available.map(o=>o.wageQuote)),intentPolicy='formal-npc-review-willingness-v1';
   const t={ordinal:person.ordinal,cid:person.registeredCid,generation:1,memberRevision:m.overlayRevision,source:'formal-autonomous-job-choice-intent-v1',verified:true,available:true,seekingEmployment:true,minimumPay,preferredSectors,policy:intentPolicy,policyDerivedNotPersonalPreference:true,persistedActorChoice:false,authorizesEmployment:false,authorizesPay:false};
   t.receipt=await hash([intentPolicy,sc(q),ip.batchReceipt,accepted.sort(),t]);intents.push(t)
  }
  const end=await first(db,headSql);if(!end||end.version!==q.worldVersion||end.now!==h.now||end.epoch_id!==q.epochId||end.epoch_at!==q.epochAt)return no('source-adapter-snapshot-advanced');
  const roster=freeze({ok:true,contract:'formal-employer-review-roster-v1',scope:sc(q),originDistrict:q.originDistrict,city:q.city,budgets:[...budgets.values()],offers,coverage:'actual-targeted-owner-certificate-only',stats,actualEconomicVacancies:null}),intentRoster=freeze({ok:true,contract:'formal-applicant-intent-roster-v1',scope:sc(q),originDistrict:q.originDistrict,city:q.city,intents,policy:'formal-npc-review-willingness-v1',persistedActorChoices:0});
  const rosterReceipt=await hash([roster,certs.sort(),ip.batchReceipt]),intentReceipt=await hash([intentRoster,rosterReceipt]);
  const exactScope=input=>same(input,q,keys)&&input.firstOrdinal===q.firstOrdinal&&input.count===q.count&&input.originDistrict===q.originDistrict&&input.city===q.city;
  // These callbacks are server closures bound to the original verified objects.
  return {ok:true,reviewInput:q,reviewDependencies:{readIdentityBatch:async input=>exactScope(input)?v:null,verifyIdentityBatch:async (candidate,input)=>candidate===v&&exactScope(input)?ip:null,readVerifiedRoster:async input=>exactScope(input)?roster:null,verifyRoster:async (candidate,input)=>candidate===roster&&exactScope(input)?{ok:true,receipt:rosterReceipt}:null,readVerifiedIntents:async input=>exactScope(input)?intentRoster:null,verifyIntents:async(candidate,input)=>candidate===intentRoster&&exactScope(input)?{ok:true,receipt:intentReceipt}:null},coverage:{...stats,autonomousReviewIntents:intents.length,actualEconomicVacancies:null,persistedActorChoices:0},writes:0,actualEmploymentAdded:0,authorizesEmployment:false,authorizesPay:false};
 }catch{return no('source-adapter-unavailable')}
}
