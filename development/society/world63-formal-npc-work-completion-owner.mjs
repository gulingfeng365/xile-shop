// Candidate only. Actual selected appointment + actual full attendance + committed
// domain task + separately authorized cash reservation. Never infers work from a shift,
// historical profession, modeled output or an appointment. No public route.
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority as E,commitFormalNpcEconomicReceipt} from './world63-formal-npc-economy-principal.mjs';
export const formalNpcWorkCompletionAuthority=Symbol('actual NPC work and employer budget owner');
const N=n=>Number.isSafeInteger(n)&&n>=0,K=s=>typeof s==='string'&&s.length>0&&s.length<=200,F=(db,s,...a)=>db.prepare(s).bind(...a).first();
const H=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),n=>n.toString(16).padStart(2,'0')).join('');
const fail=code=>({ok:false,code,authorizesPay:false});
const unpaid="NOT EXISTS(SELECT 1 FROM world63_npc_wage_reservation_releases z WHERE z.reservation_id=r.reservation_id) AND NOT EXISTS(SELECT 1 FROM world63_npc_work_completion c JOIN society_npc_economic_authorizations a ON a.proof_id=c.completion_id AND a.kind='npc-wage' AND a.principal_key=r.principal_key AND a.delta=r.amount JOIN society_receipts s ON s.actor=a.principal_key AND s.request_id=a.request_id AND s.delta=r.amount AND s.command='npc-wage' WHERE c.reservation_id=r.reservation_id)";
const firmOutstanding="SELECT COALESCE(sum(r.amount),0) FROM world63_npc_wage_reservations r WHERE r.firm_key=NEW.entity_id AND "+unpaid;
const cashGuard=(name,event)=>`CREATE TRIGGER ${name} BEFORE ${event} ON society_entities WHEN NEW.kind='firms' BEGIN SELECT RAISE(ABORT,'formal_npc_reserved_cash') WHERE (${firmOutstanding})>0 AND (json_type(NEW.body,'$.cash') IS NOT 'integer' OR json_extract(NEW.body,'$.cash')<(${firmOutstanding})); END`;
export const formalNpcWorkCompletionDDL=[
 "CREATE TABLE world63_npc_wage_reservations(reservation_id TEXT PRIMARY KEY,principal_key TEXT NOT NULL REFERENCES society_npc_economic_principals(principal_key),epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,ordinal INTEGER NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,choice_id TEXT NOT NULL,assignment_id TEXT NOT NULL,firm_key TEXT NOT NULL,site_id TEXT NOT NULL,shift_start INTEGER NOT NULL,shift_end INTEGER NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),owner_approval_id TEXT NOT NULL UNIQUE,world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,firm_revision INTEGER NOT NULL,UNIQUE(epoch_id,epoch_at,choice_id),CHECK(shift_end>shift_start))",
 "CREATE TABLE world63_npc_work_completion(completion_id TEXT PRIMARY KEY,reservation_id TEXT NOT NULL UNIQUE REFERENCES world63_npc_wage_reservations(reservation_id),source_actor TEXT NOT NULL,source_receipt TEXT NOT NULL,source_version INTEGER NOT NULL,activity_digest TEXT NOT NULL,clock_in_proof TEXT NOT NULL,clock_out_proof TEXT NOT NULL,member_revision INTEGER NOT NULL,world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,UNIQUE(source_actor,source_receipt))",
 "CREATE TABLE world63_npc_wage_reservation_releases(reservation_id TEXT PRIMARY KEY REFERENCES world63_npc_wage_reservations(reservation_id),approval_id TEXT NOT NULL UNIQUE,no_owed_work_proof TEXT NOT NULL UNIQUE,world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL)",
 "CREATE TRIGGER npc_reservation_release_guard BEFORE INSERT ON world63_npc_wage_reservation_releases BEGIN SELECT RAISE(ABORT,'reservation_release_scope') WHERE NOT EXISTS(SELECT 1 FROM world63_npc_wage_reservations r CROSS JOIN society_world w WHERE r.reservation_id=NEW.reservation_id AND w.singleton=1 AND w.version=NEW.world_version AND json_extract(w.body,'$.now')=NEW.world_ms AND NEW.world_ms>=r.shift_end AND NOT EXISTS(SELECT 1 FROM world63_npc_work_completion c WHERE c.reservation_id=r.reservation_id)); END",
 "CREATE TRIGGER npc_reservation_release_immutable BEFORE UPDATE ON world63_npc_wage_reservation_releases BEGIN SELECT RAISE(ABORT,'immutable_release'); END",
 "CREATE TRIGGER npc_reservation_release_no_delete BEFORE DELETE ON world63_npc_wage_reservation_releases BEGIN SELECT RAISE(ABORT,'immutable_release'); END",
 "CREATE TRIGGER npc_reservation_no_update BEFORE UPDATE ON world63_npc_wage_reservations BEGIN SELECT RAISE(ABORT,'immutable_reservation'); END",
 "CREATE TRIGGER npc_reservation_no_delete BEFORE DELETE ON world63_npc_wage_reservations BEGIN SELECT RAISE(ABORT,'immutable_reservation'); END",
 "CREATE TRIGGER npc_work_no_update BEFORE UPDATE ON world63_npc_work_completion BEGIN SELECT RAISE(ABORT,'immutable_completion'); END",
 "CREATE TRIGGER npc_work_no_delete BEFORE DELETE ON world63_npc_work_completion BEGIN SELECT RAISE(ABORT,'immutable_completion'); END",
 `CREATE TRIGGER npc_reservation_guard BEFORE INSERT ON world63_npc_wage_reservations BEGIN
 SELECT RAISE(ABORT,'formal_npc_reservation_scope') WHERE NOT EXISTS(
 SELECT 1 FROM society_npc_economic_principals p JOIN society_pop_members m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.ordinal=p.ordinal AND m.cid=p.cid AND m.generation=p.generation JOIN world63_formal_job_choice_receipts j ON j.epoch_id=m.epoch_id AND j.epoch_at=m.epoch_at AND j.ordinal=m.ordinal AND j.cid=m.cid AND j.generation=m.generation JOIN society_entities f ON f.kind='firms' AND f.entity_id=j.firm_key CROSS JOIN society_world w
 WHERE p.principal_key=NEW.principal_key AND m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND m.ordinal=NEW.ordinal AND m.cid=NEW.cid AND m.generation=NEW.generation AND j.request_id=NEW.choice_id AND j.outcome='candidate-selected' AND j.firm_key=NEW.firm_key AND j.site_id=NEW.site_id AND j.shift_start=NEW.shift_start AND j.shift_end=NEW.shift_end AND j.wage_quote=NEW.amount AND json_extract(m.current_json,'$.lifeState')='active' AND json_extract(m.current_json,'$.occupation.assignmentId')=NEW.assignment_id AND json_extract(m.current_json,'$.occupation.employerId')=j.employer_id AND json_extract(m.current_json,'$.occupation.roleKey')=j.role_key AND w.singleton=1 AND w.version=NEW.world_version AND json_extract(w.body,'$.now')=NEW.world_ms AND NEW.world_ms<=NEW.shift_start AND f.revision=NEW.firm_revision AND EXISTS(SELECT 1 FROM json_each(f.body,'$.formalPopPosts') post JOIN society_receipts x ON x.actor=json_extract(post.value,'$.employerUid') AND x.request_id=j.post_receipt WHERE json_extract(post.value,'$.requestId')=j.post_receipt AND json_extract(post.value,'$.ordinal')=j.ordinal AND json_extract(post.value,'$.siteId')=j.site_id AND json_extract(post.value,'$.shiftStart')=j.shift_start AND json_extract(post.value,'$.shiftEnd')=j.shift_end AND json_extract(post.value,'$.budgetPlan.amount')=NEW.amount AND x.delta=0 AND x.version<=f.revision) AND json_extract(f.body,'$.open')=1 AND NOT coalesce(json_extract(f.body,'$.sealed'),0) AND json_extract(f.body,'$.cash')>=NEW.amount+(SELECT coalesce(sum(r.amount),0) FROM world63_npc_wage_reservations r WHERE r.firm_key=NEW.firm_key AND ${unpaid})); END`,
 cashGuard('npc_reserved_firm_cash_insert','INSERT'),cashGuard('npc_reserved_firm_cash_update','UPDATE OF body'),
 `CREATE TRIGGER npc_work_completion_guard BEFORE INSERT ON world63_npc_work_completion BEGIN SELECT RAISE(ABORT,'formal_npc_completion_scope') WHERE NOT EXISTS(
 SELECT 1 FROM world63_npc_wage_reservations r JOIN society_pop_members m ON m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND m.ordinal=r.ordinal AND m.cid=r.cid AND m.generation=r.generation JOIN society_receipts s ON s.actor=NEW.source_actor AND s.request_id=NEW.source_receipt CROSS JOIN society_world w
 WHERE r.reservation_id=NEW.reservation_id AND NOT EXISTS(SELECT 1 FROM world63_npc_wage_reservation_releases z WHERE z.reservation_id=r.reservation_id) AND m.revision=NEW.member_revision AND json_extract(m.current_json,'$.occupation.assignmentId')=r.assignment_id AND json_extract(m.current_json,'$.attendance.duty')='off-duty' AND json_extract(m.current_json,'$.attendance.proofReceipt')=NEW.clock_out_proof AND json_extract(m.current_json,'$.attendance.siteId')=r.site_id AND w.singleton=1 AND w.version=NEW.world_version AND json_extract(w.body,'$.now')=NEW.world_ms AND NEW.world_ms>=r.shift_end AND s.version=NEW.source_version AND s.version<=w.version AND s.world_ms>=r.shift_end AND s.world_ms<=NEW.world_ms AND s.delta=0 AND json_valid(s.command) AND json_extract(s.command,'$.type')='formalNpcWorkComplete' AND json_extract(s.command,'$.reservationId')=r.reservation_id AND json_extract(s.command,'$.assignmentId')=r.assignment_id AND json_extract(s.command,'$.cid')=r.cid AND json_extract(s.command,'$.generation')=r.generation AND json_extract(s.command,'$.siteId')=r.site_id AND json_extract(s.command,'$.activityDigest')=NEW.activity_digest AND json_extract(s.command,'$.completed')=1 AND json_extract(s.command,'$.shiftStart')=r.shift_start AND json_extract(s.command,'$.shiftEnd')=r.shift_end AND json_type(s.command,'$.workUnits')='integer' AND json_extract(s.command,'$.workUnits')>0
 AND EXISTS(SELECT 1 FROM society_pop_events a WHERE a.epoch_id=r.epoch_id AND a.epoch_at=r.epoch_at AND a.ordinal=r.ordinal AND a.cid=r.cid AND a.generation=r.generation AND a.event_type='attendance' AND a.proof_id=NEW.clock_in_proof AND a.world_ms<=r.shift_start AND json_extract(a.next_state_json,'$.attendance.assignmentId')=r.assignment_id AND json_extract(a.next_state_json,'$.attendance.siteId')=r.site_id AND json_extract(a.next_state_json,'$.attendance.duty')='on-duty')
 AND EXISTS(SELECT 1 FROM society_pop_events a WHERE a.epoch_id=r.epoch_id AND a.epoch_at=r.epoch_at AND a.ordinal=r.ordinal AND a.cid=r.cid AND a.generation=r.generation AND a.event_type='attendance' AND a.proof_id=NEW.clock_out_proof AND a.world_ms>=r.shift_end AND json_extract(a.next_state_json,'$.attendance.assignmentId')=r.assignment_id AND json_extract(a.next_state_json,'$.attendance.siteId')=r.site_id AND json_extract(a.next_state_json,'$.attendance.duty')='off-duty')
 AND NOT EXISTS(SELECT 1 FROM society_pop_events a WHERE a.epoch_id=r.epoch_id AND a.epoch_at=r.epoch_at AND a.ordinal=r.ordinal AND a.cid=r.cid AND a.generation=r.generation AND a.event_type='attendance' AND a.revision>(SELECT revision FROM society_pop_events WHERE epoch_id=r.epoch_id AND epoch_at=r.epoch_at AND proof_id=NEW.clock_in_proof) AND a.revision<(SELECT revision FROM society_pop_events WHERE epoch_id=r.epoch_id AND epoch_at=r.epoch_at AND proof_id=NEW.clock_out_proof) AND (json_extract(a.next_state_json,'$.attendance.duty') IS NOT 'on-duty' OR json_extract(a.next_state_json,'$.attendance.assignmentId') IS NOT r.assignment_id OR json_extract(a.next_state_json,'$.attendance.siteId') IS NOT r.site_id))
 ); END`,
 `CREATE TRIGGER npc_certified_wage_guard BEFORE INSERT ON society_receipts WHEN NEW.command='npc-wage' BEGIN SELECT RAISE(ABORT,'formal_npc_work_completion_required') WHERE NOT EXISTS(SELECT 1 FROM society_npc_economic_authorizations a JOIN world63_npc_work_completion c ON c.completion_id=a.proof_id JOIN world63_npc_wage_reservations r ON r.reservation_id=c.reservation_id WHERE a.principal_key=NEW.actor AND a.request_id=NEW.request_id AND a.kind='npc-wage' AND a.delta=NEW.delta AND r.principal_key=NEW.actor AND r.amount=NEW.delta AND r.firm_key=a.firm_key AND c.member_revision=a.member_revision); END`
];
async function selected(db,q){
 const v=await readFormalNpcPrincipal(db,q,E);if(!v.ok||!v.nativeMarketAccount||!K(q?.choiceId))return null;
 const j=await F(db,"SELECT * FROM world63_formal_job_choice_receipts WHERE epoch_id=? AND epoch_at=? AND request_id=? AND ordinal=? AND cid=? AND generation=? AND outcome='candidate-selected'",v.epochId,v.epochAt,q.choiceId,v.ordinal,v.cid,v.generation);
 if(!j||!N(j.wage_quote)||j.wage_quote===0||!K(j.post_receipt)||!K(j.site_id)||!N(j.shift_start)||!N(j.shift_end)||j.shift_end<=j.shift_start||v.current.occupation?.employerId!==j.employer_id||v.current.occupation?.roleKey!==j.role_key||v.current.occupation.sector!==j.sector)return null;
 const f=await F(db,"SELECT revision,body FROM society_entities WHERE kind='firms' AND entity_id=?",j.firm_key);if(!f)return null;
 const firm=JSON.parse(f.body),post=firm.formalPopPosts?.find(x=>x.requestId===j.post_receipt&&x.ordinal===v.ordinal&&x.siteId===j.site_id&&x.roleKey===j.role_key&&x.shiftStart===j.shift_start&&x.shiftEnd===j.shift_end);
 if(!post||!K(post.employerUid))return null;
 const receipt=await F(db,"SELECT version,delta,command,world_ms FROM society_receipts WHERE actor=? AND request_id=?",post.employerUid,post.requestId);if(!receipt||receipt.delta!==0||receipt.version>f.revision||receipt.world_ms!==post.issuedAt)return null;
 let cmd;try{cmd=JSON.parse(receipt.command)}catch{return null}if(cmd.type!=='works'||cmd.request!==post.requestId||cmd.ordinal!==v.ordinal||cmd.siteId&&cmd.siteId!==j.site_id)return null;
 const assignmentId=v.current.occupation.assignmentId,actual=await F(db,"SELECT 1 ok FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=? AND event_type='appointment' AND json_extract(next_state_json,'$.occupation.assignmentId')=? AND json_extract(next_state_json,'$.occupation.employerId')=? AND json_extract(next_state_json,'$.occupation.roleKey')=?",v.epochId,v.epochAt,v.ordinal,v.cid,v.generation,assignmentId,j.employer_id,j.role_key);
 if(actual?.ok!==1)return null;
 return {v,j,f,firm,post,assignmentId}
}
export async function reserveFormalNpcWage(db,q,{readApprovedBudget}={},authority){
 if(authority!==formalNpcWorkCompletionAuthority||typeof readApprovedBudget!=='function')return fail('authority-or-budget-source');
 const c=await selected(db,q);if(!c)return fail('actual-selection-or-appointment-missing');
 const {v,j,f,firm,assignmentId}=c,reservationId='npc-wage-reservation:'+await H([v.epochId,v.epochAt,j.request_id,v.cid,v.generation,assignmentId]);
 const prior=await F(db,'SELECT reservation_id,amount FROM world63_npc_wage_reservations WHERE reservation_id=?',reservationId);if(prior)return {ok:true,replayed:true,...prior,authorizesPay:false};
 if(v.worldMs>j.shift_start||firm.open!==true||firm.sealed||firm.cash<j.wage_quote)return fail('shift-or-cash');
 // Not a conditional post budgetPlan; actual employer owner must have separately
 // approved reserving real firm cash for this exact worker/shift/amount.
 const p=await readApprovedBudget({reservationId,epochId:v.epochId,epochAt:v.epochAt,ordinal:v.ordinal,cid:v.cid,generation:v.generation,choiceId:j.request_id,assignmentId,firmKey:j.firm_key,siteId:j.site_id,shiftStart:j.shift_start,shiftEnd:j.shift_end,amount:j.wage_quote,firmRevision:f.revision,worldVersion:v.worldVersion});
 if(!p||p.approved!==true||p.source!=='formal-employer-cash-reservation-grant-v1'||p.reservationId!==reservationId||p.firmRevision!==f.revision||p.worldVersion!==v.worldVersion||p.amount!==j.wage_quote||!K(p.approvalId))return fail('actual-budget-grant-missing');
 try{await db.prepare('INSERT INTO world63_npc_wage_reservations VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(reservationId,v.principalKey,v.epochId,v.epochAt,v.ordinal,v.cid,v.generation,j.request_id,assignmentId,j.firm_key,j.site_id,j.shift_start,j.shift_end,j.wage_quote,p.approvalId,v.worldVersion,v.worldMs,f.revision).run();return {ok:true,reservationId,amount:j.wage_quote,authorizesPay:false}}catch{return fail('reservation-cas-or-capacity')}
}
// Work activity proof must come from the actual domain owner. Its original
// zero-delta receipt records real committed output; not created here.
export async function certifyFormalNpcWorkCompletion(db,q,{readVerifiedActivity}={},authority){
 if(authority!==formalNpcWorkCompletionAuthority||typeof readVerifiedActivity!=='function'||!K(q?.reservationId))return fail('authority-or-activity-source');
 const c=await selected(db,q);if(!c)return fail('actual-selection-or-appointment-missing');
 const {v,j,assignmentId}=c,r=await F(db,"SELECT * FROM world63_npc_wage_reservations WHERE reservation_id=? AND principal_key=? AND choice_id=?",q.reservationId,v.principalKey,j.request_id);
 if(!r||r.assignment_id!==assignmentId||v.worldMs<r.shift_end||v.current.attendance?.duty!=='off-duty'||v.current.attendance.assignmentId!==assignmentId||v.current.attendance.siteId!==r.site_id)return fail('full-shift-not-complete');
 const prior=await F(db,'SELECT completion_id FROM world63_npc_work_completion WHERE reservation_id=?',r.reservation_id);if(prior)return {ok:true,replayed:true,completionId:prior.completion_id,authorizesPay:false};
 const inEvent=await F(db,"SELECT proof_id FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=? AND event_type='attendance' AND world_ms<=? AND json_extract(next_state_json,'$.attendance.assignmentId')=? AND json_extract(next_state_json,'$.attendance.siteId')=? AND json_extract(next_state_json,'$.attendance.duty')='on-duty' ORDER BY world_ms DESC LIMIT 1",v.epochId,v.epochAt,v.ordinal,v.cid,v.generation,r.shift_start,assignmentId,r.site_id);
 if(!inEvent)return fail('clock-in-missing');
 const p=await readVerifiedActivity({reservationId:r.reservation_id,epochId:v.epochId,epochAt:v.epochAt,cid:v.cid,generation:v.generation,ordinal:v.ordinal,assignmentId,siteId:r.site_id,shiftStart:r.shift_start,shiftEnd:r.shift_end,worldVersion:v.worldVersion});
 if(!p||p.source!=='formal-committed-work-domain-owner-v1'||p.verified!==true||p.completed!==true||p.reservationId!==r.reservation_id||!K(p.actor)||!K(p.receiptId)||!N(p.version)||!K(p.activityDigest))return fail('actual-domain-work-missing');
 const completionId='npc-work-completion:'+await H([r.reservation_id,p.actor,p.receiptId,p.activityDigest,inEvent.proof_id,v.current.attendance.proofReceipt]);
 try{await db.prepare('INSERT INTO world63_npc_work_completion VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(completionId,r.reservation_id,p.actor,p.receiptId,p.version,p.activityDigest,inEvent.proof_id,v.current.attendance.proofReceipt,v.memberRevision,v.worldVersion,v.worldMs).run();return {ok:true,completionId,authorizesPay:false}}catch{return fail('completion-cas-or-evidence')}
}
export async function settleCertifiedNpcWorkWage(db,q,authority){
 if(authority!==formalNpcWorkCompletionAuthority||!K(q?.completionId)||!K(q?.requestId))return fail('authority-or-scope');
 const c=await selected(db,q);if(!c)return fail('actual-selection-or-appointment-missing');
 const {v,j,f,assignmentId}=c;
 const p=await F(db,"SELECT c.*,r.amount,r.firm_key,r.site_id,r.assignment_id FROM world63_npc_work_completion c JOIN world63_npc_wage_reservations r USING(reservation_id) WHERE c.completion_id=? AND r.principal_key=? AND r.choice_id=?",q.completionId,v.principalKey,j.request_id);
 if(!p||p.assignment_id!==assignmentId||v.current.attendance?.proofReceipt!==p.clock_out_proof||p.member_revision!==v.memberRevision)return fail('completed-shift-evidence-changed');
 return commitFormalNpcEconomicReceipt(db,{...q,kind:'npc-wage'},{verifyOwner:async x=>x.principalKey===v.principalKey&&x.memberRevision===v.memberRevision&&x.worldVersion===v.worldVersion?{verified:true,principalKey:v.principalKey,memberRevision:v.memberRevision,proofId:p.completion_id,firmKey:p.firm_key,firmRevision:f.revision,amount:p.amount,completedWork:true,assignmentId,attendanceReceipt:p.clock_out_proof,escrowReservedNotDebited:true}:null},E)
}

// Employer and work owners jointly prove no completed/owed work; missing data
// is never grounds to release reserved funds. No automatic expiration.
export async function releaseUnusedFormalNpcWageReservation(db,q,{readApprovedNoOwedWork}={},authority){
 if(authority!==formalNpcWorkCompletionAuthority||!K(q?.reservationId)||typeof readApprovedNoOwedWork!=='function')return fail('release-authority-or-source');
 const r=await F(db,"SELECT r.*,w.version current_version,json_extract(w.body,'$.now') current_ms FROM world63_npc_wage_reservations r CROSS JOIN society_world w WHERE r.reservation_id=? AND r.epoch_id=? AND r.epoch_at=? AND r.ordinal=? AND w.singleton=1",q.reservationId,q.epochId,q.epochAt,q.ordinal);
 if(!r||r.current_ms<r.shift_end)return fail('release-window');
 const old=await F(db,'SELECT reservation_id FROM world63_npc_wage_reservation_releases WHERE reservation_id=?',r.reservation_id);if(old)return {ok:true,replayed:true,authorizesPay:false};
 const p=await readApprovedNoOwedWork({reservationId:r.reservation_id,assignmentId:r.assignment_id,cid:r.cid,generation:r.generation,firmKey:r.firm_key,worldVersion:r.current_version,worldMs:r.current_ms});
 if(!p||p.source!=='formal-employer-and-work-owner-unused-reservation-release-v1'||p.reservationId!==r.reservation_id||p.worldVersion!==r.current_version||p.noOwedWorkVerified!==true||p.approved!==true||!K(p.approvalId)||!K(p.workProofId))return fail('actual-no-owed-work-proof-missing');
 try{await db.prepare('INSERT INTO world63_npc_wage_reservation_releases VALUES(?,?,?,?,?)').bind(r.reservation_id,p.approvalId,p.workProofId,r.current_version,r.current_ms).run();return {ok:true,released:true,authorizesPay:false}}catch{return fail('release-cas-or-owed-work')}
}
// Read-only current future reservation owner. A selected role or a past
// attendance receipt is not a scheduled trip, and no wage is paid here.
export const formalNpcScheduledReadAuthority=Symbol('actual future selected shift reservation read');
export async function readFormalNpcScheduledReservations(db,q,authority){
 if(authority!==formalNpcScheduledReadAuthority||!N(q?.worldVersion)||!N(q.worldMs)||!N(q.memberRevision)||!K(q.stateHash)||!K(q.cid)||!N(q.generation))return null;
 try{
  const v=await readFormalNpcPrincipal(db,q,E);
  const same=x=>x?.ok&&x.nativeMarketAccount&&x.current.lifeState==='active'&&x.cid===q.cid&&x.generation===q.generation&&x.memberRevision===q.memberRevision&&x.memberHash===q.stateHash&&x.worldVersion===q.worldVersion&&x.worldMs===q.worldMs;
  if(!same(v))return null;
  const horizon=q.worldMs+30*86400000;if(!N(horizon))return null;
  const list=async()=>(await db.prepare(`SELECT r.* FROM world63_npc_wage_reservations r
   WHERE principal_key=? AND epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=? AND shift_start>? AND shift_start<? AND shift_end<=?
   AND world_version<=? AND world_ms<=? AND NOT EXISTS(SELECT 1 FROM world63_npc_wage_reservation_releases z WHERE z.reservation_id=r.reservation_id)
   AND NOT EXISTS(SELECT 1 FROM world63_npc_work_completion c WHERE c.reservation_id=r.reservation_id)
   ORDER BY shift_start,reservation_id LIMIT 65`).bind(v.principalKey,q.epochId,q.epochAt,q.ordinal,q.cid,q.generation,q.worldMs,horizon,horizon,q.worldVersion,q.worldMs).all()).results;
  const rows=await list();if(!Array.isArray(rows)||rows.length>64)return null;
  const shifts=[];
  for(const r of rows){
   const selectedShift=await selected(db,{...q,choiceId:r.choice_id});
   if(!selectedShift||!same(selectedShift.v))return null;
   const {j,firm,f,assignmentId}=selectedShift;
   if(firm.open!==true||firm.sealed||f.revision>q.worldVersion||r.firm_revision>f.revision||r.assignment_id!==assignmentId||
    r.firm_key!==j.firm_key||r.site_id!==j.site_id||r.shift_start!==j.shift_start||r.shift_end!==j.shift_end||
    r.amount!==j.wage_quote||!K(r.owner_approval_id)||r.shift_start<=q.worldMs||
    shifts.some(x=>x.shiftEnd>r.shift_start))return null;
   shifts.push(Object.freeze({reservationId:r.reservation_id,assignmentId,firmKey:j.firm_key,roleKey:j.role_key,
    city:j.city,sector:j.sector,siteId:r.site_id,shiftStart:r.shift_start,shiftEnd:r.shift_end,
    sourceDigest:await H([r,j,f.revision,selectedShift.post])}));
  }
  if(JSON.stringify(await list())!==JSON.stringify(rows)||!same(await readFormalNpcPrincipal(db,q,E)))return null;
  return Object.freeze({source:'actual-original-reserved-shifts-v1',verified:true,horizon,shifts:Object.freeze(shifts),
   scopeOnly:true,completeSchedule:false,authorizesAttendance:false,authorizesPay:false,writes:0});
 }catch{return null}
}
