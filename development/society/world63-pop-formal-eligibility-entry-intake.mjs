// Source-only, sparse bridge from compact scheduler eligibility to the existing
// independently signed formal entry employer domain owner. Not an activity
// simulator, new identity authority, wage/rent/position/work-attendance writer.
import {createCompactSimulationAdmission,compactSimulationAdmissionAuthority} from './world63-pop-compact-simulation-admission.mjs';
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';

export const formalEligibilityEntryIntakePath='/api/world/world63/society/formal-eligibility-entry-intake';
const ownerPath='/api/world/world63/society/formal-entry-employer',host='https://xn--fjqs1p.shop',mode='formal-eligibility-entry-intake-one-shot-v1',maxTTL=1800000;
const fields=['mode','pilotId','dispatchApprovalReceipt','migrationApprovalReceipt','entryScopeDigest','formalDatabaseHash','issuedRealMs','expiresRealMs','ordinal','cid','generation','compactReceiptId','identityScopeHash','epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const fixed=['verified','verifiedFormalDatabase','pilotId','scopeDigest','dispatchApprovalReceipt','migrationApprovalReceipt','entryScopeDigest','formalDatabaseHash','issuedRealMs','expiresRealMs'];
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0,cidOk=x=>typeof x==='string'&&/^npc-cid-[a-f0-9]{64}$/.test(x);
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]),strict=(x,keys)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const enc=new TextEncoder(),digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(text))),b=>b.toString(16).padStart(2,'0')).join(''),hash=x=>digest(JSON.stringify(x)),active=(s,now)=>s&&N(now)&&s.issuedRealMs<=now&&now<s.expiresRealMs;
export async function formalEligibilityEntryScopeDigest(s){return s&&fields.every(k=>Object.hasOwn(s,k))?hash([mode,...fields.filter(k=>k!=='mode').map(k=>s[k])]):null}
export async function parseFormalEligibilityEntryScope(raw,now=Date.now()){
 try{if(typeof raw!=='string'||raw.length>4096)return null;const s=JSON.parse(raw);
  if(!strict(s,[...fields,'scopeDigest'])||s.mode!==mode||!K(s.pilotId)||!K(s.dispatchApprovalReceipt)||!K(s.migrationApprovalReceipt)||s.dispatchApprovalReceipt===s.migrationApprovalReceipt||!H(s.entryScopeDigest)||!H(s.formalDatabaseHash)||!H(s.scopeDigest)||!N(s.issuedRealMs)||!N(s.expiresRealMs)||s.expiresRealMs-s.issuedRealMs>maxTTL||!active(s,now)||!N(s.ordinal)||s.ordinal<1||s.ordinal>25000000||!cidOk(s.cid)||s.generation!==1||!H(s.compactReceiptId)||!H(s.identityScopeHash)||!K(s.epochId)||!N(s.epochAt)||s.epochAt===0||!pins.slice(2).every(k=>H(s[k]))||await formalEligibilityEntryScopeDigest(s)!==s.scopeDigest)return null;
  return Object.freeze({...s});
 }catch{return null}
}
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const safety={eligibilityIntakeOnly:true,actualPresenceConfirmed:false,attendanceConfirmed:false,positionChanged:false,authorizesPay:false,occupancyWrites:0,assetWrites:0,rightsAuthority:false};
const response=(v,status=200)=>Response.json({...safety,...v},{status,headers});
const fail=(code,status=409,extra={})=>response({ok:false,code,actualAppointmentConfirmed:false,...extra},status);
const get=(db,s,...a)=>db.prepare(s).bind(...a).first();
const reservationSQL='INSERT INTO world63_pop_eligibility_entry_dispatch_v1(dispatch_id,epoch_id,epoch_at,ordinal,cid,generation,origin_district,compact_receipt_id,identity_scope_hash,business_scope_hash,entry_scope_digest,dispatch_approval_receipt,checked_world_version,issued_real_ms,reserved_real_ms,expires_real_ms) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)';
async function exactSignedEntry(env,s){
 // This does NOT verify or generate a signature. The existing protected
 // employer inspect/run validates the unchanged actual owner signature.
 // Independently pin the entire raw signed configuration to avoid substitution.
 const raw=env.WORLD63_NPC_ENTRY_SCOPE;
 if(typeof raw!=='string'||raw.length>16384||await digest(raw)!==s.entryScopeDigest)return null;
 let e;try{e=JSON.parse(raw)}catch{return null}
 const p=e?.payload,job=p?.jobs?.[0];
 if(!strict(e,['payload','signature'])||!p||p.domain!=='world63-formal-npc-entry-employer-v1'||!Array.isArray(p.jobs)||p.jobs.length!==1||p.epochId!==s.epochId||p.epochAt!==s.epochAt||job?.ordinal!==s.ordinal||Object.hasOwn(job,'roleIndex')&&(job.roleIndex!==1||(job.demandSource??'player-shop-ledger-v1')!=='player-shop-ledger-v1')||typeof e.signature!=='string'||!/^[a-f0-9]{128}$/.test(e.signature))return null;
 // Exact original owner canonical scope hash and operation IDs; no new event
 // identifiers. Existing owner still checks signature and every real domain fact.
 const bytes=enc.encode(JSON.stringify([p.domain,p.approvalId,p.epochId,p.epochAt,p.issuedRealMs,p.expiresRealMs,p.jobs.map(j=>[j.ordinal,j.firmKey,j.shiftStart,j.shiftEnd,j.demandReceiptId,j.budgetMax,j.demandSource??'player-shop-ledger-v1',...(Object.hasOwn(j,'roleIndex')?[j.roleIndex]:[])])]));
 const businessScopeHash=await hash([Array.from(bytes),e.signature]);
 return Object.freeze({job:Object.freeze({...job}),roleKey:'base:'+(job.roleIndex??0),roleIndex:job.roleIndex??0,businessScopeHash,actor:'npc-entry-employer:'+job.firmKey,postId:'entry-post:'+await hash([businessScopeHash,s.ordinal,job.firmKey,job.shiftStart,job.shiftEnd]),actorId:'entry-choice:'+await hash([businessScopeHash,s.ordinal])});
}
async function priorCanonical(db,s,b,proof){
 const reservation=await get(db,'SELECT dispatch_id,business_scope_hash,entry_scope_digest FROM world63_pop_eligibility_entry_dispatch_v1 WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND (business_scope_hash=? OR entry_scope_digest=?)',s.epochId,s.epochAt,s.ordinal,b.businessScopeHash,s.entryScopeDigest);
 const post=await get(db,'SELECT request_id,delta,json_extract(command,\'$.scopeHash\') scopeHash,json_extract(command,\'$.ordinal\') ordinal,json_extract(command,\'$.roleIndex\') roleIndex,json_extract(command,\'$.roleKey\') roleKey FROM society_receipts WHERE actor=? AND request_id=?',b.actor,b.postId);
 const decision=await get(db,'SELECT cid,generation,actor_receipt,post_receipt FROM world63_formal_entry_actor_decisions WHERE scope_hash=? AND ordinal=?',b.businessScopeHash,s.ordinal);
 const selected=await get(db,"SELECT request_id,cid,generation,post_receipt,site_id,firm_key,role_key,role_index,employer_id FROM world63_formal_job_choice_receipts WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND post_receipt=? AND outcome='candidate-selected'",s.epochId,s.epochAt,s.ordinal,b.postId);
 let actual=null;
 if(post?.delta===0&&post.scopeHash===b.businessScopeHash&&post.ordinal===s.ordinal&&post.roleIndex===b.roleIndex&&post.roleKey===b.roleKey&&decision?.cid===s.cid&&decision.generation===1&&decision.actor_receipt===b.actorId&&decision.post_receipt===b.postId&&selected?.cid===s.cid&&selected.generation===1&&selected.firm_key===b.job.firmKey&&selected.role_key===b.roleKey&&selected.role_index===b.roleIndex&&selected.post_receipt===b.postId&&K(selected.site_id)){
  const assignmentId='entry-assignment:'+await hash([b.postId,selected.site_id]),eventId='appointment:'+await hash([b.actorId,selected.request_id]);
  const event=await get(db,"SELECT cid,generation,event_type,revision,json_extract(payload_json,'$.data.assignmentId') assignment_id FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND request_id=?",s.epochId,s.epochAt,s.ordinal,eventId);
  const occ=proof?.currentOccupation;
  if(event?.cid===s.cid&&event.generation===1&&event.event_type==='appointment'&&event.assignment_id===assignmentId&&proof?.materialized===true&&proof.currentLifeState==='active'&&occ?.assignmentId===assignmentId&&occ?.employerId===selected.employer_id&&occ?.sector===6&&occ?.roleKey===b.roleKey)actual={appointmentReceipt:eventId,selectionReceipt:selected.request_id,assignmentId,postReceipt:b.postId};
 }
 return {reserved:!!reservation,prior:!!(post||decision||selected),actual};
}
const closedEntry=x=>x===undefined||x===null||x===''||x==='disabled';
async function exactBody(req){
 try{const r=req.body?.getReader();if(!r)return null;const chunks=[];let len=0;for(;;){const x=await r.read();if(x.done)break;len+=x.value.length;if(len>64){await r.cancel();return null}chunks.push(x.value)}const b=new Uint8Array(len);let i=0;for(const a of chunks){b.set(a,i);i+=a.length}const x=JSON.parse(new TextDecoder().decode(b));return strict(x,['op'])&&['inspect','run-once'].includes(x.op)?x.op:null}catch{return null}
}
async function invokeOriginal(entryHandler,request,env,op){
 // Preserve the actual owner authentication headers and host/origin. This is
 // a call into the already installed protected handler, not an HTTP bypass.
 // The original external mode remains closed; an independent fixed scheduler
 // approval grants this *one internal invocation* the normal original mode.
 const inner=Object.create(env);Object.defineProperty(inner,'WORLD63_NPC_ENTRY_ACTIVE',{value:'owner-approved-entry-v1',enumerable:true});
 const h=new Headers(request.headers);h.delete('Content-Length');h.set('Content-Type','application/json');
 const r=await entryHandler(new Request(host+ownerPath,{method:'POST',headers:h,body:JSON.stringify({op})}),inner);
 if(r.status!==200)return null;const v=await r.json();
 return v?.ok===true&&v.op===op&&v.cohortSize===1&&Array.isArray(v.results)&&v.results.length===1&&v.authorizesPay===false?v.results[0]:null;
}
export function createFormalEligibilityEntryIntakeControl({authorize,c38:C,entryHandler,deploymentApproval=null,now=()=>Date.now()}={}){
 const approved=deploymentApproval&&strict(deploymentApproval,fixed)&&deploymentApproval.verified===true&&deploymentApproval.verifiedFormalDatabase===true?Object.freeze({...deploymentApproval}):null;
 const trusted=s=>approved&&same(approved,s,fixed.slice(2))&&active(s,now());
 const compact=createCompactSimulationAdmission({c38:C});
 const dispatchInput=async(env,s)=>{
  const q={...Object.fromEntries(pins.map(k=>[k,s[k]])),ordinal:s.ordinal};
  const d=await compact.dispatchInput(env,q,compactSimulationAdmissionAuthority);
  if(d?.ok!==true||d.contract!=='formal-compact-simulation-dispatch-input-v1'||d.simulationAdmitted!==true||d.ordinal!==s.ordinal||d.cid!==s.cid||d.generation!==1||d.receiptId!==s.compactReceiptId||d.scopeHash!==s.identityScopeHash||!H(d.identityBatchReceipt)||d.actualActivityScheduled!==false||d.rightsAuthority!==false)return null;
  const old=await readUnifiedGeneratedAdmission(env.XILE_DB,{epochId:s.epochId,epochAt:s.epochAt,ordinal:s.ordinal,originDistrict:d.originDistrict,generation:1},unifiedGeneratedAdmissionAuthority);
  if(old?.formalRangeAdmitted!==true||old.materializationOpen!==true||old.admissionSource!=='first-batch-range-v1'||old.registeredCid!==s.cid||old.registeredGeneration!==1||old.materialized!==d.materialized||old.baseRangePlanHash!==s.baseRangePlanHash)return null;
  // Compare authoritative current business state, not just the existence of a
  // member; eligibility never grants authority for an occupation or life.
  if(old.materialized&&(old.current?.lifeState??null)!==d.currentLifeState)return null;
  if(old.materialized&&d.currentLifeState==='active'&&JSON.stringify(old.current?.occupation??null)!==JSON.stringify(d.currentOccupation??null))return null;
  return d;
 };
 return async function control(req,env){
  const s=await parseFormalEligibilityEntryScope(env?.WORLD63_POP_ELIGIBILITY_ENTRY_SCOPE,now());
  if(!s||!trusted(s)||typeof authorize!=='function'||typeof entryHandler!=='function'||!env?.XILE_DB?.prepare||!env.XILE_DB.batch||env.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||!K(env.XILE_OWNER_UID)||!closedEntry(env.WORLD63_NPC_ENTRY_ACTIVE)||env.WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE||env.WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE||env.WORLD63_NPC_ECONOMY_ZERO_OPEN||typeof env.WORLD63_NPC_ENTRY_OWNER_KEY!=='string'||!env.WORLD63_NPC_ENTRY_OWNER_KEY)return fail('not-open',404);
  const u=new URL(req.url);if(u.origin!==host||u.pathname!==formalEligibilityEntryIntakePath||u.search||req.method!=='POST'||req.headers.get('Origin')!==host||req.headers.get('X-Xile-Map-Mode')!=='national-63'||!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')??'')||!['same-origin','none',''].includes(req.headers.get('Sec-Fetch-Site')??''))return fail('invalid-owner-request',400);
  let uid;try{uid=await authorize(req,env)}catch{return fail('owner-authority-unavailable',503)}if(uid!==env.XILE_OWNER_UID)return fail('not-authorized',403);
  const op=await exactBody(req);if(!op)return fail('invalid-request',400);
  let b,d,prior,inspection;
  try{
   b=await exactSignedEntry(env,s);if(!b)return fail('exact-signed-entry-scope-required');
   d=await dispatchInput(env,s);if(!d)return fail('fresh-eligible-first-range-proof-required');
   prior=await priorCanonical(env.XILE_DB,s,b,d);
   if(prior.actual)return response({ok:true,code:'canonical-existing-appointment-read-only',actualAppointmentConfirmed:true,actualCurrentLifeState:'active',materialized:true,newIntakeDispatched:false,newActualAppointment:null,reservationRetained:prior.reserved,...prior.actual});
   if(prior.reserved||prior.prior)return fail('previous-dispatch-reconcile-only',409,{reservationRetained:prior.reserved,actualCurrentLifeState:d.currentLifeState,materialized:d.materialized,newIntakeDispatched:false});
   if(d.dispatchKind==='recorded-life-state-not-active'||d.currentLifeState==='active'&&d.currentOccupation!==null||!['needs-real-life-fact','verified-active-domain-owner-review'].includes(d.dispatchKind))return fail('no-eligible-entry-action');
   // Read-only original owner signature + real adult history, current demand,
   // mapped site, role, budget, stock and vacancy inspection.
   inspection=await invokeOriginal(entryHandler,req,env,'inspect');
   if(inspection?.ok!==true||inspection.adultVerified!==true||inspection.ordinal!==s.ordinal||inspection.firmKey!==b.job.firmKey||b.roleIndex===1&&(inspection.roleIndex!==1||inspection.roleKey!==b.roleKey)||inspection.shiftStart!==b.job.shiftStart||inspection.shiftEnd!==b.job.shiftEnd||inspection.materialized!==d.materialized||inspection.authorizesPay!==false||inspection.writes!==0)return fail('canonical-entry-owner-inspection-unverified');
   if(op==='inspect')return response({ok:true,code:'legal-entry-intake-ready-read-only',actualAppointmentConfirmed:false,actualCurrentLifeState:d.currentLifeState,materialized:d.materialized,newIntakeDispatched:false,requiresSeparateCanonicalOwnerRun:true});
   // Refresh exact proof and original signature pin after potentially slow
   // inspection. No life/location/demand claim comes from browser input.
   const fresh=await dispatchInput(env,s),again=await exactSignedEntry(env,s);
   if(!fresh||fresh.materialized!==d.materialized||fresh.currentLifeState!==d.currentLifeState||JSON.stringify(fresh.currentOccupation)!==JSON.stringify(d.currentOccupation)||again?.businessScopeHash!==b.businessScopeHash||!trusted(s))return fail('entry-scope-changed-before-dispatch');
   d=fresh;const p=await priorCanonical(env.XILE_DB,s,b,d);if(p.actual||p.prior||p.reserved)return fail('previous-dispatch-reconcile-only',409,{reservationRetained:p.reserved});
  }catch{return fail('intake-preflight-unavailable',503)}
  // One sparse atomic durable dispatch claim. Even if commit response is lost
  // no original entry call occurs, and future instances see reservation.
  // It is not an admission, appointment, life or wage receipt.
  if(!trusted(s))return fail('not-open',404);
  try{
   const r=await env.XILE_DB.prepare(reservationSQL).bind(s.scopeDigest,s.epochId,s.epochAt,s.ordinal,s.cid,1,d.originDistrict,s.compactReceiptId,s.identityScopeHash,b.businessScopeHash,s.entryScopeDigest,s.dispatchApprovalReceipt,d.observedWorldVersion,s.issuedRealMs,now(),s.expiresRealMs).run();
   if(r?.success!==true||r.meta?.changes!==1)return fail('dispatch-reservation-unconfirmed',409,{reservationState:'unknown',newIntakeDispatched:false});
  }catch{return fail('dispatch-reservation-unconfirmed',409,{reservationState:'unknown',newIntakeDispatched:false})}
  if(!trusted(s)||!(await exactSignedEntry(env,s)))return fail('reserved-scope-closed',409,{reservationRetained:true,newIntakeDispatched:false});
  // Fresh revocation/public-source check at the dispatch boundary. The
  // canonical owner then independently fences all of its actual business
  // writes; in-flight canonical operation must be reconciled, not restarted.
  const final=await dispatchInput(env,s);
  if(!final||final.materialized!==d.materialized||final.currentLifeState!==d.currentLifeState||JSON.stringify(final.currentOccupation)!==JSON.stringify(d.currentOccupation)||!trusted(s))return fail('reserved-eligibility-no-longer-current',409,{reservationRetained:true,newIntakeDispatched:false});
  let outcome=null;try{outcome=await invokeOriginal(entryHandler,req,env,'run')}catch{/* no retry */}
  try{
   const verified=await dispatchInput(env,s),actual=verified&&await priorCanonical(env.XILE_DB,s,b,verified);
   if(actual?.actual)return response({ok:true,code:'canonical-actual-appointment-verified',actualAppointmentConfirmed:true,actualCurrentLifeState:'active',materialized:true,materializedNew:d.materialized===false?1:0,reservationRetained:true,newIntakeDispatched:true,newActualAppointment:outcome?.ok===true&&outcome.appointmentConfirmed===true&&outcome.replayed!==true?1:null,...actual.actual});
  }catch{/* no retry */}
  return fail('canonical-dispatch-result-reconcile-only',409,{reservationRetained:true,newIntakeDispatched:true,newActualAppointment:null});
 }
}
