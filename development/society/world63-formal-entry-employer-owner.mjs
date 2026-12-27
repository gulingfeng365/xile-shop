// Production integration candidate: signed, explicit small cohort entry-level
// retail hiring in an existing system-operated unit. No player account,
// invoice, wage, cash debit, location, attendance or professional credential.
import {entryDecisionTable,verifyFormalEntryRenewal} from './world63-formal-entry-renewal.mjs';
import {address,jobAt,shiftMs} from '../../site/city2d-jobs.js';
import {requirements} from '../../site/city2d-schools.js';
import {identity,routinePhase,delayAt} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace} from './world63-workplace-space.mjs';
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';
import {readFormalC38Bridge,ensureC38GeneratedMember,c38IdentityLifecycleAuthority} from './world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {ageFromC38Birth} from './world63-c38-origin-identity-read.mjs';
import {readFormalPopMember,formalPopEventProofDescriptor,appendFormalPopEvent,prepareFormalPopEventCommit,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {readClock} from './worker.mjs';
import {runAutonomousNpcJobChoices,autonomousNpcJobAuthority} from './world63-formal-autonomous-job-controller.mjs';
import {readFormalJobChoice,formalJobReadAuthority} from './world63-formal-job-choice-owner.mjs';
import {createFormalEntryEmployerControl,formalEntryEmployerControlPath} from './world63-formal-entry-employer-control.mjs';
export const formalEntryEmployerAuthority=Symbol('approved NPC entry-employer owner');
const DOMAIN='world63-formal-npc-entry-employer-v1',N=x=>Number.isSafeInteger(x)&&x>=0,K=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=160;
const E=x=>new TextEncoder().encode(JSON.stringify(x)),hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join(''),unhex=x=>typeof x==='string'&&/^(?:[\da-f]{2})+$/.test(x)?Uint8Array.from(x.match(/../g),b=>parseInt(b,16)):null;
const hash=async x=>hex(await crypto.subtle.digest('SHA-256',E(x))),get=(db,s,...a)=>db.prepare(s).bind(...a).first(),parse=s=>{try{return JSON.parse(s)}catch{return null}};
const fail=code=>({ok:false,code,authorizesPay:false,attendanceConfirmed:false,positionChanged:false});
// Fixed class only: never send raw exceptions, SQL, identifiers or credentials.
function runtimeFailure(e){
 const msg=String(e?.message??'');
 if(/subrequests?|too many queries|query limit/i.test(msg))return 'entry-internal-subrequest-limit';
 if(/D1_ERROR|SQLITE|database error|SQL error/i.test(msg))return 'entry-internal-db-error';
 if(/RPC|remote service|service binding/i.test(msg))return 'entry-internal-remote-error';
 if(e?.name==='TypeError')return 'entry-internal-type-error';
 return 'entry-employer-source-unavailable';
}
const exactKeys=(o,k)=>o&&Object.keys(o).sort().join(',')===k.split(',').sort().join(',');
// The legacy role0 signed byte layout is immutable. Explicit new role1 is
// appended to the tuple and can never be smuggled onto an old signature.
export function entryEmployerApprovalBytes(p){return E([p.domain,p.approvalId,p.epochId,p.epochAt,p.issuedRealMs,p.expiresRealMs,p.jobs.map(j=>[j.ordinal,j.firmKey,j.shiftStart,j.shiftEnd,j.demandReceiptId,j.budgetMax,j.demandSource??"player-shop-ledger-v1",...(Object.hasOwn(j,'roleIndex')?[j.roleIndex]:[])])])}
const entryRole=j=>j.roleIndex??0,entryRoleKey=j=>'base:'+entryRole(j),entryLegacyId=j=>String(Number(j.firmKey)*5+entryRole(j));
// The new cashier requires real, current independently verified qualification.
// This private interface is constructor-injected, never an HTTP/body/env claim.
// No current production provider is presumed or installed by this candidate.
export async function readEntryCurrentRoleQualification(p,c,authority){
 if(authority!==formalEntryEmployerAuthority)return null;
 if(entryRole(p.j)===0)return {receiptId:'entry-qual:'+await hash([c.actorId]),basis:'existing-role-zero-exam'};
 const owner=p.qualificationOwner;if(typeof owner?.read!=='function'||typeof owner?.verify!=='function')return null;
 const q={epochId:p.x.epochId,epochAt:p.x.epochAt,ordinal:p.j.ordinal,cid:c.a.registeredCid,generation:1,firmKey:p.j.firmKey,roleIndex:1,roleKey:'base:1',sector:6,worldVersion:c.h.version,worldMs:c.w.now,qualificationCode:'sector6-base1-national-current-qualification-v1',requiredPass:requirements(c.f,1,{}).pass};
 const r=await owner.read(Object.freeze({...q}));if(!r||r.source!=='formal-current-role-qualification-owner-v1'||r.verified!==true||r.result!=='met'||!K(r.receiptId)||Object.keys(q).some(k=>r[k]!==q[k])||!N(q.requiredPass)||q.requiredPass<1||await owner.verify(r,Object.freeze({...q}))!==true)return null;
 return {receiptId:r.receiptId,basis:'verified-professional-proof'};
}
async function permit(env,ordinal,cleanup=false){
 const p=parse(env?.WORLD63_NPC_ENTRY_SCOPE),key=unhex(env?.WORLD63_NPC_ENTRY_OWNER_KEY),now=Date.now();
 if(!exactKeys(p,'payload,signature')||key?.length!==32||!unhex(p.signature)||!exactKeys(p.payload,'domain,approvalId,epochId,epochAt,issuedRealMs,expiresRealMs,jobs'))return null;
 const x=p.payload;if(x.domain!==DOMAIN||!K(x.approvalId)||!K(x.epochId)||!N(x.epochAt)||!N(x.issuedRealMs)||!N(x.expiresRealMs)||x.issuedRealMs>now||(!cleanup&&x.expiresRealMs<=now)||x.expiresRealMs-x.issuedRealMs>86400000||!Array.isArray(x.jobs)||!x.jobs.length||x.jobs.length>32||new Set(x.jobs.map(j=>j.ordinal)).size!==x.jobs.length||new Set(x.jobs.map(j=>j.demandReceiptId)).size!==x.jobs.length)return null;
 for(const j of x.jobs)if(!exactKeys(j,'ordinal,firmKey,shiftStart,shiftEnd,demandReceiptId,budgetMax'+(Object.hasOwn(j,'demandSource')?',demandSource':'')+(Object.hasOwn(j,'roleIndex')?',roleIndex':''))||!['player-shop-ledger-v1','legacy-npc-daybook-observed-v1'].includes(j.demandSource??'player-shop-ledger-v1')||Object.hasOwn(j,'roleIndex')&&(j.roleIndex!==1||(j.demandSource??'player-shop-ledger-v1')!=='player-shop-ledger-v1')||!N(j.ordinal)||j.ordinal<1||j.ordinal>25000000||!K(j.firmKey)||!/^(0|[1-9]\d{0,2})$/.test(j.firmKey)||Number(j.firmKey)%12!==6||Number(j.firmKey)>=756||!N(j.shiftStart)||!N(j.shiftEnd)||j.shiftEnd-j.shiftStart!==shiftMs||!K(j.demandReceiptId)||!N(j.budgetMax)||j.budgetMax<1)return null;
 const vk=await crypto.subtle.importKey('raw',key,'Ed25519',false,['verify']);if(!await crypto.subtle.verify('Ed25519',vk,unhex(p.signature),entryEmployerApprovalBytes(x)))return null;
 const j=x.jobs.find(j=>j.ordinal===ordinal);if(!j)return null;const result={x,j,scopeHash:await hash([Array.from(entryEmployerApprovalBytes(x)),p.signature]),actor:'npc-entry-employer:'+j.firmKey};
 // Original cleanup always retains its existing exact old-scope semantics; a
 // renewal needs a separately verified voluntary consent bound to fresh scope.
 if(!cleanup&&env.WORLD63_NPC_ENTRY_RENEWAL_SCOPE){result.renewal=await verifyFormalEntryRenewal(env,result,now);if(!result.renewal)return null}
 return result
}
// Server-only current cashier conflict check. A missing prior identity is
// unknown, not a vacancy. Role0 and unrelated units cannot occupy this seat.
export async function readEntryCashierConflictingAssignment(db,x,j,authority){
 if(authority!==formalEntryEmployerAuthority||!db?.prepare||!K(x?.epochId)||!N(x.epochAt)||!K(j?.firmKey)||!N(j.ordinal)||entryRole(j)!==1)return null;
 try{const occupied=await get(db,`SELECT 1 ok FROM world63_formal_job_choice_receipts z LEFT JOIN society_pop_members m ON m.epoch_id=z.epoch_id AND m.epoch_at=z.epoch_at AND m.ordinal=z.ordinal AND m.cid=z.cid AND m.generation=z.generation WHERE z.epoch_id=? AND z.epoch_at=? AND z.firm_key=? AND z.role_key='base:1' AND z.outcome='candidate-selected' AND z.ordinal<>? AND (m.ordinal IS NULL OR json_type(m.current_json,'$.occupation') IS NULL OR (json_extract(m.current_json,'$.occupation.roleKey')='base:1' AND json_extract(m.current_json,'$.occupation.employerId')=z.employer_id)) LIMIT 1`,x.epochId,x.epochAt,j.firmKey,j.ordinal);return occupied?.ok===1}catch{return null}
}
// Read the pre-existing actual consumption receipt; never mint a demand
// record or infer one from model workload. This is a server-only owner read.
export async function readEntryPlayerShopDemand(db,j,h,w,authority){
 if(authority!==formalEntryEmployerAuthority||!db?.prepare||!K(j?.demandReceiptId)||!K(j.firmKey)||!N(h?.version)||!N(w?.now))return null;
 try{const demands=(await db.prepare("SELECT command,delta,version,world_ms FROM society_receipts WHERE request_id=? AND delta<0 AND actor<>'' AND EXISTS(SELECT 1 FROM users u WHERE u.id=society_receipts.actor) AND json_valid(command) AND json_extract(command,'$.type')='shop' AND json_extract(command,'$.firm')=? LIMIT 2").bind(j.demandReceiptId,Number(j.firmKey)).all()).results,demand=demands.length===1?demands[0]:null,cmd=parse(demand?.command);
 if(!cmd||cmd.request!==j.demandReceiptId||!N(cmd.price)||cmd.price<1||demand.delta!==-cmd.price||!N(demand.version)||!N(demand.world_ms)||demand.version>h.version||demand.world_ms>w.now||w.now-demand.world_ms>86400000)return null;
 return {source:'player-shop-ledger-v1',reference:j.demandReceiptId,at:demand.world_ms,price:cmd.price}}catch{return null}
}
const headSQL="SELECT version,body FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2";
function free(w,city,from,until,role=0){const a=identity('civic-'+(city*60+30+role));if(!a)return false;let t=from;for(let i=0;i<32&&t<until;i++){const p=routinePhase(a,t,delayAt(w.routines?.[a.id],t));if([0,1].includes(p.index)||!Number.isFinite(p.remainingMs))return false;t+=Math.max(1,Math.ceil(p.remainingMs))}return t>=until}
async function context(env,p,report){
 const denied=code=>{if(typeof report==='function')report(code);return null};
 const db=env.XILE_DB,j=p.j,x=p.x;
 const selectedSql=`SELECT w.version,w.body,EXISTS(SELECT 1 FROM world63_formal_job_choice_receipts c JOIN ${entryDecisionTable(p)} d ON d.epoch_id=c.epoch_id AND d.epoch_at=c.epoch_at AND d.ordinal=c.ordinal AND d.cid=c.cid AND d.post_receipt=c.post_receipt WHERE c.epoch_id=? AND c.epoch_at=? AND c.ordinal=? AND c.firm_key=? AND c.outcome='candidate-selected' AND c.admission_source='first-batch-range-v1' AND d.scope_hash=?) stable FROM society_world w WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
 let h=await get(db,selectedSql,x.epochId,x.epochAt,j.ordinal,j.firmKey,p.scopeHash),w=parse(h?.body),clock=h?.stable===1?null:await readClock(env);const stable=h?.stable===1;

 if(!w||!N(w.now)||!N(h.version)||!stable&&!N(clock?.worldMs))return denied('entry-clock-head-unverified');
 if(!stable&&clock.paused!==false)return denied('entry-clock-paused');
 if(!stable&&clock.worldMs<w.now)return denied('entry-clock-before-head');
 if(!stable&&clock.worldMs-w.now>300000)return denied('entry-clock-lag');
 if(w.now>=j.shiftStart||j.shiftStart-w.now>86400000)return denied('entry-shift-window');
 const a=await readUnifiedGeneratedAdmission(db,{epochId:x.epochId,epochAt:x.epochAt,ordinal:j.ordinal,...(stable?{}:{worldVersion:h.version})},unifiedGeneratedAdmissionAuthority);
 if(!a?.formalRangeAdmitted||!a.materializationOpen||a.registeredGeneration!==1||a.baselineCity!==Math.floor(Number(j.firmKey)/12)||p.renewal&&a.registeredCid!==p.renewal.cid){
  if(typeof report==='function'){const later=await get(db,headSQL);if(N(later?.version)&&later.version>h.version)return denied('entry-admission-world-advanced')}
  return denied('entry-admission-unverified')
 }
 let frow,n;
 if(stable){
  if(a.admissionSource!=='first-batch-range-v1'||!a.materialized||!N(a.worldVersion))return denied('entry-admission-unverified');
  const snapshot=await get(db,`SELECT w.version,w.body,f.revision firm_revision,f.body firm_body,n.body legacy_body FROM society_world w LEFT JOIN society_entities f ON f.kind='firms' AND f.entity_id=? LEFT JOIN society_entities n ON n.kind='npcs' AND n.entity_id=? WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`,j.firmKey,entryLegacyId(j));
  h=snapshot&&{version:snapshot.version,body:snapshot.body};w=parse(h?.body);clock=await readClock(env);frow=snapshot&&{revision:snapshot.firm_revision,body:snapshot.firm_body};n=snapshot&&{body:snapshot.legacy_body};
  if(!w||!N(h.version)||h.version<a.worldVersion||!N(w.now)||!N(clock?.worldMs))return denied('entry-clock-head-unverified');
  if(clock.paused!==false)return denied('entry-clock-paused');if(clock.worldMs<w.now)return denied('entry-clock-before-head');if(clock.worldMs-w.now>300000)return denied('entry-clock-lag');
  if(w.now>=j.shiftStart||j.shiftStart-w.now>86400000)return denied('entry-shift-window');
 }else {frow=await get(db,"SELECT revision,body FROM society_entities WHERE kind='firms' AND entity_id=?",j.firmKey);n=await get(db,"SELECT body FROM society_entities WHERE kind='npcs' AND entity_id=?",entryLegacyId(j));}
 const f=parse(frow?.body),city=Math.floor(Number(j.firmKey)/12),roleIndex=entryRole(j),roleKey=entryRoleKey(j),job=jobAt(f,roleIndex);
 // No privately-owned property, human employees or professional jobs.
 if(!f||f.city!==city||f.sector!==6||f.name!==address(city,6).name||f.owner!==null||f.privateOwner||f.publicOffice||f.open!==true||f.sealed||f.hiring!==true||!N(frow.revision))return denied('entry-unit-unverified');
 if(f.staff?.length!==0)return denied('entry-role-occupied');
 if(!job||job.title!==jobAt({sector:6},roleIndex)?.title||job.duty!==jobAt({sector:6},roleIndex)?.duty||job.requires!==0||roleIndex===0&&requirements(f,0,{}).pass!==0||roleIndex===1&&requirements(f,1,{}).pass<1)return denied('entry-role-eligibility');
 if(!N(job.pay)||job.pay<1||job.pay>j.budgetMax||!N(f.cash)||f.cash<job.pay||!N(f.stock)||f.stock<1)return denied('entry-budget-or-stock');
 if(!free(w,city,j.shiftStart,j.shiftEnd,roleIndex))return denied('entry-legacy-schedule');
 const legacy=parse(n?.body);if(!legacy||legacy.coverUntil>w.tick)return denied('entry-legacy-cover');
 const demandSource=j.demandSource??'player-shop-ledger-v1';let demandProof;
 if(demandSource==='player-shop-ledger-v1'){
  demandProof=await readEntryPlayerShopDemand(db,j,h,w,formalEntryEmployerAuthority);if(!demandProof)return denied('entry-demand-player');
 }else{
  // Existing formal daybook shop() changes NPC funds, unit cash and stock
  // before writing this actual processed latest sale. It is a real demand
  // observation, NOT an invented player ledger transaction or customer UID.
  const prior=f.formalPopPosts?.find(s=>s.ordinal===j.ordinal&&s.budgetPlan?.scopeHash===p.scopeHash&&s.demandProof?.source===demandSource);
  const sale=prior?.demandProof??f.lastReceipt;
  if(!N(sale?.at)||!N(sale?.price)||sale.price<1||sale.at>w.now||w.now-sale.at>86400000||'npc-sale:'+await hash([j.firmKey,sale.at,sale.price])!==j.demandReceiptId)return denied('entry-demand-legacy');
  demandProof={source:demandSource,reference:j.demandReceiptId,at:sale.at,price:sale.price};
 }
 const map=expand(region(simulate(0)),0,()=>{});map.syncWorks(w.works??{});map.syncSites(w.development??{});const space=workplaceSpace(map,address(city,6).id,1),station=space?.stations?.find(s=>s.key==='base-'+roleIndex&&s.capacity===1&&s.roles.includes(roleKey));
 if(!station)return denied('entry-site-unverified');
 const posts=f.formalPopPosts??[];if(!Array.isArray(posts)||posts.length>=128)return denied('entry-post-inventory');
 const postId='entry-post:'+await hash([p.scopeHash,j.ordinal,j.firmKey,j.shiftStart,j.shiftEnd]),actorId='entry-choice:'+await hash([p.scopeHash,j.ordinal]),matching=posts.filter(s=>s.requestId===postId);
 const prior=matching[0];
 if(matching.length>1||prior&&(!exactKeys(prior,'requestId,employerUid,ordinal,rangeApprovalId,roleKey,baseRole,siteId,shiftStart,shiftEnd,issuedAt,budgetPlan,source,demandProof')||prior.employerUid!==p.actor||prior.ordinal!==j.ordinal||prior.rangeApprovalId!==a.rangeApprovalId||prior.roleKey!==roleKey||prior.baseRole!==roleIndex||prior.siteId!==station.id||prior.shiftStart!==j.shiftStart||prior.shiftEnd!==j.shiftEnd||!N(prior.issuedAt)||prior.issuedAt>w.now||prior.issuedAt>=j.shiftStart||!exactKeys(prior.budgetPlan,'amount,scopeHash,kind')||prior.budgetPlan.scopeHash!==p.scopeHash||prior.budgetPlan.amount!==job.pay||prior.budgetPlan.kind!=='conditional-entry-earmark-no-wage-claim'||prior.source!==DOMAIN||!exactKeys(prior.demandProof,'source,reference,at,price')||prior.demandProof.source!==demandProof.source||prior.demandProof.reference!==demandProof.reference||prior.demandProof.at!==demandProof.at||prior.demandProof.price!==demandProof.price))return denied('entry-post-contract');
 if(posts.some(s=>s.requestId!==postId&&(roleIndex===1||s.roleKey==='base:1')&&s.demandProof?.reference===j.demandReceiptId))return denied('entry-demand-already-assigned');
 // A still-live prior cashier assignment is not a vacancy even if its scheduled
 // shift ended. Missing member state also fails closed; only proven other/
 // cleared occupation allows the separate station to be considered.
 if(roleIndex===1&&await readEntryCashierConflictingAssignment(db,x,j,formalEntryEmployerAuthority)!==false)return denied('entry-role-occupied');
 if(posts.some(s=>s.requestId!==postId&&(s.ordinal===j.ordinal||s.siteId===station.id)&&s.shiftStart<j.shiftEnd&&s.shiftEnd>j.shiftStart))return denied('entry-post-overlap');
 // Internal job-budget earmark; existing cash remains untouched. Other live
 // posts must have explicit earmarks; legacy spending is not locked and cash
 // is revalidated before appointment. This never grants a wage claim.
 const reserved=posts.filter(s=>s.requestId!==postId&&s.shiftEnd>w.now);if(reserved.some(s=>!N(s.budgetPlan?.amount))||reserved.reduce((v,s)=>v+s.budgetPlan.amount,0)+job.pay>f.cash)return denied('entry-budget-reserved');
 const employerId='formal-unit:'+await hash([x.epochId,x.epochAt,j.firmKey]),assignmentId='entry-assignment:'+await hash([postId,station.id]);
 const c={h,w,a,f,frow,city,job,station,postId,actorId,matching:matching[0]??null,employerId,assignmentId,demandProof,stable,roleIndex,roleKey};c.qualification=await readEntryCurrentRoleQualification(p,c,formalEntryEmployerAuthority);if(!c.qualification)return denied('entry-current-role-qualification-unverified');return c
}
async function readHistory(env,p,c){
 const b=await readFormalC38Bridge(env);if(!b||b.manifest.epochId!==p.x.epochId||b.manifest.epochAt!==p.x.epochAt)return null;
 const v=await b.bridge.lookup({formalOrdinal:p.j.ordinal},identityBridgeAuthority),clock=await readClock(env),age=ageFromC38Birth(v?.sourceBirthMs,c.w.now);
 if(!v?.admitted||v.formalCid!==c.a.registeredCid||v.generation!==1||v.aliasOnly!==true||clock.paused!==false||clock.worldMs<c.w.now||clock.worldMs-c.w.now>300000||!N(age)||age<18||age>130)return null;
 return {age,manifestId:b.manifestId,birthMs:v.sourceBirthMs}
}
function postShape(p,c){return {requestId:c.postId,employerUid:p.actor,ordinal:p.j.ordinal,rangeApprovalId:c.a.rangeApprovalId,roleKey:c.roleKey,baseRole:c.roleIndex,siteId:c.station.id,shiftStart:p.j.shiftStart,shiftEnd:p.j.shiftEnd,issuedAt:c.w.now,budgetPlan:{amount:c.job.pay,scopeHash:p.scopeHash,kind:'conditional-entry-earmark-no-wage-claim'},source:DOMAIN,demandProof:c.demandProof}}
const postCommand=(p,c)=>({type:'works',op:'formal-post-generated',request:c.postId,firm:Number(p.j.firmKey),roleIndex:c.roleIndex,ordinal:p.j.ordinal,city:c.city,roleKey:c.roleKey,rangeApprovalId:c.a.rangeApprovalId,shiftStart:p.j.shiftStart,shiftEnd:p.j.shiftEnd,scopeHash:p.scopeHash,demandReceiptId:p.j.demandReceiptId,demandSource:c.demandProof.source,demandProof:c.demandProof,budgetMax:p.j.budgetMax});
async function post(env,p,c){
 const db=env.XILE_DB,prior=await get(db,'SELECT command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?',p.actor,c.postId);
 if(prior)return {ok:!!c.matching&&prior.command===JSON.stringify(postCommand(p,c))&&prior.delta===0&&prior.world_ms===c.matching.issuedAt&&prior.version<=c.frow.revision&&c.matching.budgetPlan?.scopeHash===p.scopeHash};
 if(c.matching||await get(db,'SELECT 1 FROM users WHERE id=?',p.actor))return {ok:false};
 const v=c.h.version+1,body=JSON.stringify({...c.f,formalPopPosts:[...(c.f.formalPopPosts??[]),postShape(p,c)]});
 // Existing society_guard serializes with normal game events. A single
 // transaction appends the zero-delta system post and changes only its unit
 // and world version. No stock, balance, wage, account or time adjustment.
 let conflict=false;
 try{await db.batch([db.prepare("INSERT INTO society_receipts VALUES(CASE WHEN EXISTS(SELECT 1 FROM society_entities WHERE kind='firms' AND entity_id=? AND revision=? AND body=?) THEN ? ELSE NULL END,?,?,?,?,?)").bind(p.j.firmKey,c.frow.revision,c.frow.body,p.actor,c.postId,JSON.stringify(postCommand(p,c)),0,v,c.w.now),db.prepare("UPDATE society_entities SET revision=?,body=? WHERE kind='firms' AND entity_id=? AND revision=?").bind(v,body,p.j.firmKey,c.frow.revision),db.prepare('UPDATE society_world SET version=? WHERE singleton=1 AND version=?').bind(v,c.h.version)])}catch(e){conflict=/(?:^|[^a-z_])society_conflict(?:$|[^a-z_])/.test(String(e?.message??''))}
 if(await get(db,'SELECT 1 FROM society_receipts WHERE actor=? AND request_id=? AND version=?',p.actor,c.postId,v))return {ok:true};
 // Only an explicit production DB guard ABORT plus independent proof of
 // no receipt and unchanged unit allows the single internal revalidation.
 if(!conflict)return {ok:false};
 const h=await get(db,headSQL),f=await get(db,"SELECT revision,body FROM society_entities WHERE kind='firms' AND entity_id=?",p.j.firmKey);
 const absent=!await get(db,'SELECT 1 FROM society_receipts WHERE actor=? AND request_id=?',p.actor,c.postId);
 return {ok:false,revalidate:absent&&N(h?.version)&&h.version>c.h.version&&f?.revision===c.frow.revision&&f.body===c.frow.body}
}
async function actorDecision(env,p,c,hist){
 const db=env.XILE_DB,existing=await get(db,`SELECT * FROM ${entryDecisionTable(p)} WHERE scope_hash=? AND ordinal=?`,p.scopeHash,p.j.ordinal);
 if(existing)return existing.cid===c.a.registeredCid&&existing.post_receipt===c.postId&&existing.age===hist.age?existing:null;
 const m=await readFormalPopMember(db,{...p.x,ordinal:p.j.ordinal},formalPopDurableAuthority);
 if(m&&(m.current?.occupation!=null||!['active',null].includes(m.current?.lifeState)))return null;
 // This is an authored simulation actor's actual own application event, not
 // a claim that an archival historical person has been observed alive today.
 const values=[p.scopeHash,p.x.epochId,p.x.epochAt,p.j.ordinal,c.a.registeredCid,1,c.postId,c.h.version,c.w.now,hist.age,hist.manifestId,c.job.pay,c.actorId];
 if(p.renewal)values.push(p.renewal.oldLeaveRequest,p.renewal.consentDigest);
 try{await db.prepare('INSERT INTO '+entryDecisionTable(p)+' VALUES('+values.map(()=>'?').join(',')+')').bind(...values).run()}catch{}
 return await get(db,`SELECT * FROM ${entryDecisionTable(p)} WHERE scope_hash=? AND ordinal=?`,p.scopeHash,p.j.ordinal)
}
// Domain proof and canonical event are inserted in one guarded D1 batch.
// A missing/changed business guard forces NOT NULL violation on the event;
// this also prevents a stale existing proof from bypassing the business CAS.
// No new trigger or weaker version semantics.
async function commitEntryPreparedEvent(db,ev,m,guard,guardArgs){
 if(typeof prepareFormalPopEventCommit!=='function')return fail('entry-event-runtime-contract-unavailable');
 const prepared=await prepareFormalPopEventCommit(ev,m,formalPopDurableAuthority);if(!prepared)return fail('event-descriptor');
 const d=prepared.descriptor,args=prepared.eventArgs,proofArgs=[d.epochId,d.epochAt,d.proofId,d.kind,d.ordinal,d.cid,d.generation,d.expectedRevision,d.worldVersion,d.payloadHash,d.authorityDomain];
 let attempted=false;
 try{
  attempted=true;
  await db.batch([
   db.prepare(`INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain)
    SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE ${guard} ON CONFLICT(epoch_id,epoch_at,proof_id) DO NOTHING`).bind(...proofArgs,...guardArgs),
   db.prepare(`INSERT INTO society_pop_events(epoch_id,epoch_at,ordinal,cid,generation,request_id,proof_id,event_type,world_version,world_ms,expected_revision,revision,payload_json,payload_hash,prior_state_hash,next_state_json,next_state_hash)
    VALUES(CASE WHEN ${guard} THEN ? ELSE NULL END,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(...guardArgs,...args)
  ])
 }catch{}
 // Confirm exact durable receipt. An ambiguous transport failure cannot
 // trigger a second append. Existing prior request may have completed.
 try{
  const r=await get(db,'SELECT ordinal,cid,generation,event_type,proof_id,payload_hash,revision FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND request_id=?',ev.epochId,ev.epochAt,ev.requestId);
  if(!r||r.ordinal!==ev.ordinal||r.cid!==ev.cid||r.generation!==ev.generation||r.event_type!==ev.type||r.proof_id!==ev.proofId||r.payload_hash!==d.payloadHash||r.revision!==ev.expectedRevision+1)return fail('event-cas-or-proof-conflict');
  const member=await readFormalPopMember(db,ev,formalPopDurableAuthority);if(!member)return fail('event-current-state-unverified');
  return {ok:true,member,revision:r.revision,writes:attempted?null:0}
 }catch{return fail('event-receipt-unavailable')}
}
export async function issueFormalEntryEvent(env,p,c,m,kind,data,decisionId,authority){
 if(authority!==formalEntryEmployerAuthority||!['life-state','appointment'].includes(kind)||kind==='appointment'&&(data?.sector!==6||data?.roleKey!==entryRoleKey(p.j)))return fail('owner-authority-required');
 const db=env.XILE_DB,requestId=kind+':'+await hash([c.actorId,decisionId]),proofId='entry-proof:'+await hash([requestId,c.h.version,m.overlayRevision]);
 const ev={epochId:p.x.epochId,epochAt:p.x.epochAt,ordinal:p.j.ordinal,populationReference:m.populationReference,cid:m.registeredCid,generation:1,requestId,proofId,expectedRevision:m.overlayRevision,worldMs:c.w.now,worldVersion:c.h.version,type:kind,data};
 let guard=`EXISTS(SELECT 1 FROM ${entryDecisionTable(p)} WHERE scope_hash=? AND ordinal=? AND cid=? AND post_receipt=? AND actor_receipt=?)
 AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=?)
 AND EXISTS(SELECT 1 FROM society_entities WHERE kind='firms' AND entity_id=? AND revision=? AND body=? AND json_extract(body,'$.cash')>=?)`;
 const gate=[p.scopeHash,p.j.ordinal,m.registeredCid,c.postId,c.actorId,c.h.version,c.w.now,p.j.firmKey,c.frow.revision,c.frow.body,c.job.pay];
 if(kind==='appointment'){
  guard+=` AND EXISTS(SELECT 1 FROM world63_formal_job_choice_receipts WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=1 AND request_id=? AND post_receipt=? AND outcome='candidate-selected' AND member_revision=? AND firm_key=? AND employer_id=? AND site_id=? AND role_key=? AND role_index=? AND shift_start=? AND shift_end=? AND wage_quote=?)`;
  gate.push(p.x.epochId,p.x.epochAt,p.j.ordinal,m.registeredCid,decisionId,c.postId,m.overlayRevision,p.j.firmKey,c.employerId,c.station.id,entryRoleKey(p.j),entryRole(p.j),p.j.shiftStart,p.j.shiftEnd,c.job.pay);
  if(c.selectedIdentityArgs){
   if(!Array.isArray(c.selectedMapArgs))return fail('event-current-state-unverified');
   guard+=' AND '+selectedIdentityGuard+` AND EXISTS(SELECT 1 FROM society_world w JOIN society_entities n ON n.kind='npcs' AND n.entity_id=? WHERE w.singleton=1 AND json_extract(w.body,'$.works') IS ? AND json_extract(w.body,'$.development') IS ? AND json_extract(w.body,?) IS ? AND json_extract(n.body,'$.coverUntil') IS ?)`;
   gate.push(...c.selectedIdentityArgs,...c.selectedMapArgs);
  }
 }else if(decisionId!==c.actorId)return fail('actor-activation-receipt-unverified');
 return commitEntryPreparedEvent(db,ev,m,guard,gate)
}
const issueEvent=(env,p,c,m,kind,data,decisionId)=>issueFormalEntryEvent(env,p,c,m,kind,data,decisionId,formalEntryEmployerAuthority);

// An already committed candidate is a durable business decision. Global
// tick versions are execution fences, not the identity of that decision.
async function selectedRow(db,p,c){
 return get(db,"SELECT * FROM world63_formal_job_choice_receipts WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND post_receipt=? AND outcome='candidate-selected'",p.x.epochId,p.x.epochAt,p.j.ordinal,c.postId)
}
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const stateDigest=async x=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x))));
const selectedIdentityGuard=`EXISTS(SELECT 1 FROM society_pop_members m
 JOIN society_pop_generated_policy gp ON gp.epoch_id=m.epoch_id AND gp.epoch_at=m.epoch_at
 JOIN society_pop_generated_ranges gr ON gr.epoch_id=m.epoch_id AND gr.epoch_at=m.epoch_at AND gr.origin_district=?
 JOIN world63_c38_alias_index ai ON ai.formal_ordinal=m.ordinal AND ai.formal_cid=m.cid AND ai.generation=m.generation AND ai.origin_district=gr.origin_district
 JOIN world63_c38_allocation_manifest mf ON mf.manifest_id=ai.manifest_id AND mf.epoch_id=m.epoch_id AND mf.epoch_at=m.epoch_at AND mf.range_plan_hash=gp.plan_hash
 WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal=? AND m.cid=? AND m.generation=1 AND m.source_kind='generated-npc' AND m.source_key=m.population_ref AND m.source_revision=0 AND m.revision=? AND m.state_hash=? AND gp.approval_id=? AND gp.plan_hash=? AND gp.generated_count=600000 AND gp.linked_old_count=0 AND ai.manifest_id=?
 AND EXISTS(SELECT 1 FROM json_each(gr.ranges_json) r WHERE m.ordinal BETWEEN json_extract(r.value,'$[0]') AND json_extract(r.value,'$[1]'))
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=m.epoch_id AND e.world_ms=m.epoch_at)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=ai.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=m.cid)
 AND NOT EXISTS(SELECT 1 FROM society_entities n WHERE n.kind IN ('people','npcs') AND json_type(n.body,'$.cid')='text' AND json_extract(n.body,'$.cid')=m.cid))`;
async function refreshSelectedDomain(env,p,c,history,m){
 const db=env.XILE_DB,j=p.j,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(!c.stable||!history||!m||m.registeredCid!==c.a.registeredCid||m.registeredGeneration!==1||m.overlayRevision!==c.a.overlayRevision||!eq(m.current,c.a.current))return null;
 const identityArgs=[c.a.originDistrict,p.x.epochId,p.x.epochAt,j.ordinal,m.registeredCid,m.overlayRevision,await stateDigest(m.current),c.a.rangeApprovalId,c.a.rangePlanHash,history.manifestId];
 const snap=await get(db,`SELECT w.version,w.body,f.revision firm_revision,f.body firm_body,n.body legacy_body FROM society_world w JOIN society_entities f ON f.kind='firms' AND f.entity_id=? JOIN society_entities n ON n.kind='npcs' AND n.entity_id=? WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND ${selectedIdentityGuard}`,j.firmKey,entryLegacyId(j),...identityArgs),clock=await readClock(env),w=parse(snap?.body),legacy=parse(snap?.legacy_body),routineId='civic-'+(c.city*60+30+entryRole(j));
 if(!w||!legacy||!N(snap.version)||snap.version<c.h.version||!N(w.now)||w.now<c.w.now||w.now>=j.shiftStart||j.shiftStart-w.now>86400000||clock.paused!==false||clock.worldMs<w.now||clock.worldMs-w.now>300000||ageFromC38Birth(history.birthMs,w.now)!==history.age||legacy.coverUntil>w.tick||!free(w,c.city,j.shiftStart,j.shiftEnd,entryRole(j))||!eq(w.works??{},c.w.works??{})||!eq(w.development??{},c.w.development??{})||!eq(w.routines?.[routineId]??null,c.w.routines?.[routineId]??null)||snap.firm_revision!==c.frow.revision||snap.firm_body!==c.frow.body||(await permit(env,j.ordinal))?.scopeHash!==p.scopeHash)return null;
 const current={...c,h:{version:snap.version,body:snap.body},w};const qualification=await readEntryCurrentRoleQualification(p,current,formalEntryEmployerAuthority);if(!qualification||qualification.receiptId!==c.qualification.receiptId)return null;return {...current,qualification,selectedIdentityArgs:identityArgs,selectedMapArgs:[entryLegacyId(j),w.works==null?null:JSON.stringify(w.works),w.development==null?null:JSON.stringify(w.development),'$.routines.'+routineId,w.routines?.[routineId]==null?null:JSON.stringify(w.routines[routineId]),legacy.coverUntil??null]};
}
async function resumeSelected(env,p,c,selected){
 const db=env.XILE_DB,j=p.j;
 // Revalidate complete current domain and actual owner signature before
 // using the immutable prior choice. There is no call to post/claim/choose.
 if(!c?.stable)c=await context(env,p);
 if(!c?.matching||!c.stable)return fail('prior-selected-receipt-current-domain-mismatch');
 const history=await readHistory(env,p,c);if(!history)return fail('signed-adult-birth-unavailable');
 const m=c.a;
 // Reuse the already cryptographically verified canonical selected member.
 // One immutable receipt snapshot supplies every original actor/selection/
 // posting field; final domain read+CAS will revalidate the state itself.
 const r=await get(db,`SELECT c.*,d.cid _d_cid,d.generation _d_generation,d.epoch_id _d_epoch_id,d.epoch_at _d_epoch_at,d.actor_receipt _d_actor_receipt,d.post_receipt _d_post_receipt,d.age _d_age,d.manifest_id _d_manifest_id,d.wage_quote _d_wage_quote,r.command _p_command,r.delta _p_delta,r.version _p_version,r.world_ms _p_world_ms FROM world63_formal_job_choice_receipts c JOIN ${entryDecisionTable(p)} d ON d.scope_hash=? AND d.ordinal=c.ordinal JOIN society_receipts r ON r.actor=? AND r.request_id=c.post_receipt WHERE c.epoch_id=? AND c.epoch_at=? AND c.ordinal=? AND c.post_receipt=? AND c.outcome='candidate-selected'`,p.scopeHash,p.actor,p.x.epochId,p.x.epochAt,j.ordinal,c.postId);
 const actual=r&&Object.fromEntries(Object.entries(r).filter(([k])=>!k.startsWith('_d_')&&!k.startsWith('_p_'))),decision=r&&Object.fromEntries(Object.entries(r).filter(([k])=>k.startsWith('_d_')).map(([k,v])=>[k.slice(3),v])),posted=r&&Object.fromEntries(Object.entries(r).filter(([k])=>k.startsWith('_p_')).map(([k,v])=>[k.slice(3),v]));
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(!m||!decision||decision.cid!==m.registeredCid||decision.generation!==1||decision.epoch_id!==p.x.epochId||decision.epoch_at!==p.x.epochAt||decision.actor_receipt!==c.actorId||decision.post_receipt!==c.postId||decision.age!==history.age||decision.manifest_id!==history.manifestId||decision.wage_quote!==c.job.pay||m.current?.lifeState!=='active'||m.current.age!==history.age||m.registeredGeneration!==1||m.registeredCid!==c.a.registeredCid||!actual||!eq(actual,selected)||selected.cid!==m.registeredCid||selected.generation!==1||selected.member_revision!==m.overlayRevision||selected.admission_approval!==c.a.rangeApprovalId||selected.firm_key!==j.firmKey||!N(selected.firm_revision)||!N(selected.world_version)||selected.firm_revision>c.frow.revision||selected.firm_revision>selected.world_version||selected.world_version>c.h.version||!N(selected.observed_cash)||selected.observed_cash<selected.wage_quote||selected.role_key!==c.roleKey||selected.role_index!==c.roleIndex||selected.sector!==6||selected.city!==c.city||selected.employer_id!==c.employerId||selected.site_id!==c.station.id||selected.shift_start!==j.shiftStart||selected.shift_end!==j.shiftEnd||selected.wage_quote!==c.job.pay||selected.choice!=='apply'||selected.qualification_receipt!==c.qualification.receiptId||selected.worksite_receipt!=='entry-site:'+await hash([c.actorId])||selected.budget_receipt!=='entry-budget:'+await hash([c.actorId])||!posted||posted.command!==JSON.stringify(postCommand(p,c))||posted.delta!==0||posted.world_ms!==c.matching.issuedAt||!N(posted.version)||posted.version>selected.firm_revision||posted.version>c.frow.revision)return fail('prior-selected-receipt-current-domain-mismatch');
 if(m.current.occupation!==null)return fail('already-employed');
 // Perform the expensive signed history/site validation once. Immediately
 // before the canonical event fence, re-read the exact relevant state in a
 // single SQL snapshot; a mere version advance cannot invalidate a choice.
 // A change to actual map/development, routines, unit, age or covered shift
 // does invalidate it. No fabricated position, wage or duty.
 const live=await refreshSelectedDomain(env,p,c,history,m);
 if(!live)return fail('prior-selected-receipt-current-domain-mismatch');
 const rr=await issueEvent(env,p,live,m,'appointment',{employerId:c.employerId,sector:6,roleKey:c.roleKey,assignmentId:c.assignmentId},selected.request_id);
 if(rr.code==='entry-event-runtime-contract-unavailable')return rr;
 if(rr.ok&&rr.member?.current?.occupation?.assignmentId===c.assignmentId)return {ok:true,appointmentConfirmed:true,receiptId:selected.request_id,ordinal:j.ordinal,attendanceConfirmed:false,positionChanged:false,authorizesPay:false,budgetPlan:c.job.pay};
 // Do not automatically repeat an ambiguous event append. The immutable
 // selected row remains recoverable through the originally authorized owner
 // operation, with a fresh exact member and business fence.
 return fail('appointment-recoverable-pending')
}
export async function runFormalEntryEmployer(env,ordinal,authority,qualificationOwner=null){
 if(authority!==formalEntryEmployerAuthority||!N(ordinal)||!env?.XILE_DB?.prepare)return fail('owner-authority-required');
 try{
 const p=await permit(env,ordinal);if(!p)return fail('signed-cohort-approval-required');p.qualificationOwner=qualificationOwner;
 let c=await context(env,p);if(!c)return fail('actual-demand-site-capacity-budget-or-clock-unavailable');
 const existing=c.stable?c.a:await readFormalPopMember(env.XILE_DB,{...p.x,ordinal},formalPopDurableAuthority);
 if(existing?.current?.occupation){return existing.current.occupation.assignmentId===c.assignmentId?{ok:true,replayed:true,appointmentConfirmed:true,attendanceConfirmed:false,authorizesPay:false,positionChanged:false}:fail('already-employed')}
 const previouslySelected=await selectedRow(env.XILE_DB,p,c);
 if(previouslySelected)return await resumeSelected(env,p,c,previouslySelected);
 let history=await readHistory(env,p,c);if(!history)return fail('signed-adult-birth-unavailable');
 if(!p.renewal&&await get(env.XILE_DB,"SELECT 1 FROM world63_formal_job_choice_receipts WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND outcome='candidate-selected'",p.x.epochId,p.x.epochAt,ordinal))return fail('prior-selected-receipt-current-domain-mismatch');
 if((await permit(env,ordinal))?.scopeHash!==p.scopeHash)return fail('signed-cohort-approval-required');
 let posted=await post(env,p,c);
 if(!posted.ok&&posted.revalidate===true){
  const z=await context(env,p);
  if(!z||z.matching||z.postId!==c.postId||z.frow.revision!==c.frow.revision||z.frow.body!==c.frow.body||env.WORLD63_NPC_ENTRY_ACTIVE!=='owner-approved-entry-v1')return fail('post-revalidation-rejected');
  history=await readHistory(env,p,z);if(!history||(await permit(env,ordinal))?.scopeHash!==p.scopeHash)return fail('post-revalidation-rejected');
  c=z;posted=await post(env,p,c);
 }
 if(!posted.ok)return fail('post-receipt-cas-conflict');
 c=await context(env,p);if(!c?.matching||(await permit(env,ordinal))?.scopeHash!==p.scopeHash)return fail('post-currently-unverified');
 const decision=await actorDecision(env,p,c,history);if(!decision)return fail('actor-activation-receipt-unverified');
 const claim=await ensureC38GeneratedMember(env,{epochId:p.x.epochId,epochAt:p.x.epochAt,ordinal,worldVersion:c.h.version,rangeApprovalId:c.a.rangeApprovalId},c38IdentityLifecycleAuthority);if(!claim.ok)return fail('member-recoverable-pending');
 let m=claim.member;if(m.current?.lifeState==null){
  const r=await issueEvent(env,p,c,m,'life-state',{lifeState:'active',age:history.age},decision.actor_receipt);if(!r.ok)return fail('activation-event-recoverable');m=r.member
 }
 if(m.current.lifeState!=='active'||m.current.age!==history.age||m.current.occupation!==null)return fail('current-actor-not-available');
 const q={epochId:p.x.epochId,epochAt:p.x.epochAt,ordinal,cid:m.registeredCid,generation:1,populationReference:m.populationReference,worldVersion:c.h.version,worldMs:c.w.now,firmKey:p.j.firmKey,roleIndex:c.roleIndex,roleKey:c.roleKey,postReceipt:c.postId,requestId:c.actorId},scope={...q,employerId:c.employerId,siteId:c.station.id,shiftStart:p.j.shiftStart,shiftEnd:p.j.shiftEnd,committed:true};
 const ref={qualificationReceipt:c.qualification.receiptId,worksiteReceipt:'entry-site:'+await hash([c.actorId]),budgetReceipt:'entry-budget:'+await hash([c.actorId])};
 // The actual employer owner derives proofs from its durable committed post,
 // current entry-level no-exam rules, mapped station and explicit earmark.
 // Earmark is conditional availability, not a payment or global cash lock.
 const fresh=async()=>{const z=await context(env,p);return !!z?.matching&&z.h.version===c.h.version&&z.frow.revision===c.frow.revision&&z.f.cash===c.f.cash&&z.qualification.receiptId===c.qualification.receiptId&&(await permit(env,ordinal))?.scopeHash===p.scopeHash};
 const db=env.XILE_DB;
 // A durable selection may appear while another invocation is active.
 const priorSelected=await selectedRow(db,p,c);
 if(priorSelected)return await resumeSelected(env,p,c,priorSelected);
 const r=await runAutonomousNpcJobChoices(env.XILE_DB,[q],{
 readApplicantState:async()=>({...q,source:'formal-npc-applicant-state-owner',committed:true,receiptId:decision.actor_receipt,age:history.age,active:true,currentOccupation:null,available:true,seekingEmployment:true,minimumPay:c.job.pay,preferredSectors:[6]}),
 readCandidateProofReferences:async()=>({...q,...ref}),
 readVerifiedQualification:async x=>await fresh()&&x.receiptId===ref.qualificationReceipt?{...scope,receiptId:ref.qualificationReceipt,source:'formal-employment-eligibility',qualificationVerified:true,available:true,accepted:true,qualificationBasis:c.qualification.basis}:null,
 readVerifiedWorksite:async x=>await fresh()&&x.receiptId===ref.worksiteReceipt?{...scope,receiptId:ref.worksiteReceipt,source:'formal-worksite-shift-owner',actualSiteVerified:true,legacyWindowClear:true,slotReserved:true}:null,
 readVerifiedBudget:async x=>await fresh()&&x.receiptId===ref.budgetReceipt?{...scope,receiptId:ref.budgetReceipt,source:'formal-employer-budget-owner',available:c.f.cash,observedCash:c.f.cash,wageQuote:c.job.pay,reserved:true,reservationScope:'conditional-entry-earmark-only'}:null
 },autonomousNpcJobAuthority);
 // Read the durable original candidate even if a later global tick made
 // the controller's transient selection result stale.
 const selected=await selectedRow(db,p,c);
 if(!selected)return fail('candidate-not-currently-selected');
 return await resumeSelected(env,p,c,selected);
 }catch(e){return fail(runtimeFailure(e))}
}

// Definite end-of-contract cleanup only. A signed expired scope may clear its
// own previously committed assignment but can never open a new job.
export async function closeFormalEntryAppointment(env,ordinal,authority){
 if(authority!==formalEntryEmployerAuthority||!N(ordinal))return fail('owner-authority-required');
 try{
  const p=await permit(env,ordinal,true);if(!p)return fail('signed-cohort-approval-required');const db=env.XILE_DB,h=await get(db,headSQL),w=parse(h?.body),clock=await readClock(env),j=p.j;
  if(!w||!N(w.now)||w.now<j.shiftEnd||clock.paused!==false||clock.worldMs<w.now||clock.worldMs-w.now>300000)return fail('contract-not-ended-or-clock-unverified');
  const d=await get(db,'SELECT * FROM world63_formal_entry_actor_decisions WHERE scope_hash=? AND ordinal=?',p.scopeHash,ordinal);
  const m=await readFormalPopMember(db,{...p.x,ordinal},formalPopDurableAuthority);
  if(!d||!m||m.registeredCid!==d.cid||m.registeredGeneration!==1)return fail('previous-actor-unverified');
  const frow=await get(db,"SELECT revision,body FROM society_entities WHERE kind='firms' AND entity_id=?",j.firmKey),f=parse(frow?.body),posts=f?.formalPopPosts;
  if(!Array.isArray(posts))return fail('previous-post-unavailable');const post=posts.find(s=>s.requestId===d.post_receipt&&s.ordinal===ordinal&&s.budgetPlan?.scopeHash===p.scopeHash&&s.shiftEnd===j.shiftEnd);
  if(!post)return fail('previous-post-unverified');
  const assignmentId='entry-assignment:'+await hash([d.post_receipt,post.siteId]),requestId='entry-leave:'+await hash([d.actor_receipt,assignmentId]);
  const prior=await get(db,'SELECT 1 ok FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND request_id=?',p.x.epochId,p.x.epochAt,requestId);
  if(prior?.ok===1)return {ok:true,replayed:true,contractClosed:true,authorizesPay:false};
  if(m.current?.occupation?.assignmentId!==assignmentId||m.current?.attendance?.duty==='on-duty')return fail('unrelated-assignment-or-actual-duty-owner-required');
  const proofId='entry-leave-proof:'+await hash([requestId,h.version,m.overlayRevision]),ev={epochId:p.x.epochId,epochAt:p.x.epochAt,ordinal,populationReference:m.populationReference,cid:m.registeredCid,generation:1,requestId,proofId,expectedRevision:m.overlayRevision,worldMs:w.now,worldVersion:h.version,type:'leave',data:{assignmentId}};
  const guard=`EXISTS(SELECT 1 FROM world63_formal_entry_actor_decisions WHERE scope_hash=? AND ordinal=? AND cid=? AND post_receipt=? AND actor_receipt=?)
    AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,'$.now')>=?)
    AND EXISTS(SELECT 1 FROM society_entities WHERE kind='firms' AND entity_id=? AND revision=? AND body=?)`;
  const event=await commitEntryPreparedEvent(db,ev,m,guard,[p.scopeHash,ordinal,m.registeredCid,d.post_receipt,d.actor_receipt,h.version,j.shiftEnd,j.firmKey,frow.revision,frow.body]);return event.ok?{ok:true,contractClosed:true,authorizesPay:false}:fail('contract-close-recoverable');
 }catch{return fail('contract-close-source-unavailable')}
}

export async function inspectFormalEntryEmployer(env,ordinal,authority,qualificationOwner=null){
 if(authority!==formalEntryEmployerAuthority)return {ok:false,code:'owner-authority-required'};
 try{const p=await permit(env,ordinal);if(!p)return {ok:false,code:'signed-cohort-approval-required'};p.qualificationOwner=qualificationOwner;let stage='actual-demand-site-capacity-budget-or-clock-unavailable';let c=await context(env,p,code=>{stage=code});if(!c)return {ok:false,code:stage};const h=await readHistory(env,p,c);if(!h)return {ok:false,code:'signed-adult-birth-unavailable'};if(c.stable){c=await refreshSelectedDomain(env,p,c,h,c.a);if(!c)return {ok:false,code:'prior-selected-receipt-current-domain-mismatch'}}return {ok:true,ordinal,city:c.city,firmKey:p.j.firmKey,roleIndex:c.roleIndex,roleKey:c.roleKey,roleTitle:c.job.title,siteId:c.station.id,worldVersion:c.h.version,worldMs:c.w.now,shiftStart:p.j.shiftStart,shiftEnd:p.j.shiftEnd,demandSource:c.demandProof.source,observedDemandAt:c.demandProof.at,observedDemandPrice:c.demandProof.price,adultVerified:true,actualCash:c.f.cash,budgetPlan:c.job.pay,materialized:c.a.materialized,actualAppointment:null,authorizesPay:false,writes:0}}catch{return {ok:false,code:'entry-employer-source-unavailable'}}
}
export const formalEntryEmployerPath='/api/world/world63/society/formal-entry-employer';
export function createProtectedFormalEntryEmployer({authorize,qualificationOwner=null}={}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
 // No arbitrary ordinal/price/site input. Only one bounded cohort from
 // explicitly signed operator config; no default activation or user token.
 const enabled=env=>env?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&['owner-inspection-entry-v1','owner-approved-entry-v1','owner-cleanup-entry-v1'].includes(env.WORLD63_NPC_ENTRY_ACTIVE)&&K(env.XILE_OWNER_UID)&&!!env.WORLD63_NPC_ENTRY_SCOPE&&!!env.WORLD63_NPC_ENTRY_OWNER_KEY&&typeof authorize==='function';
 const api=async (request,env)=>{
  if(!enabled(env))return reply({error:'not-open'},404);
  const url=new URL(request.url);if(url.protocol!=='https:'||url.hostname!=='xn--fjqs1p.shop'||url.port||url.pathname!==formalEntryEmployerPath||url.search||request.method!=='POST'||request.headers.get('origin')!==url.origin||request.headers.get('content-type')!=='application/json'||request.headers.get('X-Xile-Map-Mode')!=='national-63')return reply({error:'invalid-owner-request'},400);
  let uid;try{uid=await authorize(request,env)}catch{return reply({error:'auth-unavailable'},503)}
  if(typeof uid!=='string'||uid!==env.XILE_OWNER_UID)return reply({error:'not-authorized'},403);
  let input;try{const raw=await request.text();if(raw.length>128)return reply({error:'invalid-request'},400);input=JSON.parse(raw)}catch{return reply({error:'invalid-request'},400)}
  if(!exactKeys(input,'op')||!['inspect','run','close'].includes(input.op))return reply({error:'invalid-op'},400);
  if(env.WORLD63_NPC_ENTRY_ACTIVE==='owner-inspection-entry-v1'&&input.op!=='inspect'||env.WORLD63_NPC_ENTRY_ACTIVE==='owner-cleanup-entry-v1'&&input.op!=='close')return reply({error:'operation-not-open'},403);
  const scope=parse(env.WORLD63_NPC_ENTRY_SCOPE);const ordinals=scope?.payload?.jobs?.map(j=>j.ordinal);if(!Array.isArray(ordinals)||ordinals.length<1||ordinals.length>4)return reply({error:'invalid-scope'},400);
  let first;try{first=await permit(env,ordinals[0],input.op==='close')}catch{return reply({error:'scope-verification-unavailable'},503)}if(!first)return reply({error:'scope-not-verified'},403);
  // First pilot is one NPC, remaining scopes may run bounded groups only.
  // No credentials, source birth record, user data or secret signature returned.
  const result=[];
  for(const o of ordinals.slice(0,4)){
   const r=input.op==='inspect'?await inspectFormalEntryEmployer(env,o,formalEntryEmployerAuthority,qualificationOwner):input.op==='run'?await runFormalEntryEmployer(env,o,formalEntryEmployerAuthority,qualificationOwner):await closeFormalEntryAppointment(env,o,formalEntryEmployerAuthority);
   result.push(r)
  }
  return reply({ok:true,op:input.op,scopeId:first.x.approvalId,results:result,cohortSize:ordinals.length,boundedInvocation:4,authorizesPay:false});
 };
 const control=createFormalEntryEmployerControl({authorize,enabled,api,apiPath:formalEntryEmployerPath});
 return (request,env)=>new URL(request.url).pathname===formalEntryEmployerControlPath?control(request,env):api(request,env);
}
