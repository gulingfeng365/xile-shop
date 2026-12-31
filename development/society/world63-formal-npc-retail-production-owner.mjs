// Independent original sector6 base:0 bakery production task. No fake player,
// counter sale attribution, wage, login or public endpoint.
import {performFormalNpcRetailProduction} from './model.mjs';
import {readState,writeState} from './storage.mjs';
import {jobAt} from '../../site/city2d-jobs.js';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority as E} from './world63-formal-npc-economy-principal.mjs';
export const formalNpcRetailProductionAuthority=Symbol('authoritative bakery work owner');
const N=n=>Number.isSafeInteger(n)&&n>=0,K=s=>typeof s==='string'&&s.length>0&&s.length<=200,F=(db,s,...a)=>db.prepare(s).bind(...a).first();
const H=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),n=>n.toString(16).padStart(2,'0')).join('');
const fail=code=>({ok:false,code,authorizesPay:false});
const ACTOR='system-formal-npc-work';
export const formalNpcRetailProductionDDL=[
 "CREATE TABLE world63_formal_npc_retail_production_tasks(task_id TEXT PRIMARY KEY,reservation_id TEXT NOT NULL UNIQUE REFERENCES world63_npc_wage_reservations(reservation_id),receipt_id TEXT NOT NULL UNIQUE,principal_key TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,assignment_id TEXT NOT NULL,site_id TEXT NOT NULL,member_revision INTEGER NOT NULL,attendance_proof TEXT NOT NULL,motion_receipt TEXT NOT NULL UNIQUE,accepted_task_receipt TEXT NOT NULL UNIQUE,world_version_before INTEGER NOT NULL,world_version_after INTEGER NOT NULL,world_ms INTEGER NOT NULL,activity_json TEXT NOT NULL CHECK(json_valid(activity_json)),activity_digest TEXT NOT NULL CHECK(length(activity_digest)=64),CHECK(world_version_after=world_version_before+1))",
 "CREATE TRIGGER npc_retail_owner_reserved_key BEFORE INSERT ON users WHEN NEW.id='system-formal-npc-work' BEGIN SELECT RAISE(ABORT,'reserved_npc_work_owner'); END",
 "CREATE TRIGGER npc_retail_task_immutable BEFORE UPDATE ON world63_formal_npc_retail_production_tasks BEGIN SELECT RAISE(ABORT,'immutable_retail_task'); END",
 "CREATE TRIGGER npc_retail_task_no_delete BEFORE DELETE ON world63_formal_npc_retail_production_tasks BEGIN SELECT RAISE(ABORT,'immutable_retail_task'); END",
 `CREATE TRIGGER npc_retail_task_guard BEFORE INSERT ON world63_formal_npc_retail_production_tasks BEGIN SELECT RAISE(ABORT,'retail_production_actual_receipt_required') WHERE NOT EXISTS(
 SELECT 1 FROM world63_npc_wage_reservations r JOIN society_npc_economic_principals p ON p.principal_key=r.principal_key JOIN society_pop_members m ON m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND m.ordinal=r.ordinal AND m.cid=r.cid AND m.generation=r.generation JOIN society_receipts x ON x.actor='system-formal-npc-work' AND x.request_id=NEW.receipt_id JOIN society_world w ON w.singleton=1 JOIN society_entities f ON f.kind='firms' AND f.entity_id=r.firm_key
 WHERE r.reservation_id=NEW.reservation_id AND p.principal_key=NEW.principal_key AND m.cid=NEW.cid AND m.generation=NEW.generation AND m.revision=NEW.member_revision AND r.assignment_id=NEW.assignment_id AND r.site_id=NEW.site_id AND json_extract(m.current_json,'$.occupation.assignmentId')=r.assignment_id AND json_extract(m.current_json,'$.occupation.roleKey')='base:0' AND json_extract(m.current_json,'$.occupation.sector')=6 AND json_extract(m.current_json,'$.lifeState')='active' AND json_extract(m.current_json,'$.attendance.duty')='on-duty' AND json_extract(m.current_json,'$.attendance.siteId')=r.site_id AND json_extract(m.current_json,'$.attendance.proofReceipt')=NEW.attendance_proof AND NEW.world_ms>=r.shift_start AND NEW.world_ms<r.shift_end AND x.version=NEW.world_version_after AND x.world_ms=NEW.world_ms AND x.delta=0 AND json_valid(x.command) AND json_extract(x.command,'$.type')='formalNpcRetailProduction' AND json_extract(x.command,'$.taskId')=NEW.task_id AND json_extract(x.command,'$.activityDigest')=NEW.activity_digest AND json_extract(x.command,'$.reservationId')=r.reservation_id AND json_extract(x.command,'$.cid')=m.cid AND json_extract(x.command,'$.generation')=m.generation AND w.version=NEW.world_version_after AND json_extract(w.body,'$.now')=NEW.world_ms AND f.revision=NEW.world_version_after AND json_extract(f.body,'$.cash')=json_extract(NEW.activity_json,'$.firmCashAfter') AND json_extract(f.body,'$.stock')=json_extract(NEW.activity_json,'$.firmStockAfter') AND json_extract(w.body,'$.treasury')=json_extract(NEW.activity_json,'$.treasuryAfter') AND json_extract(NEW.activity_json,'$.inputUnits')=1 AND json_extract(NEW.activity_json,'$.outputUnits') IN(2,3) AND json_extract(NEW.activity_json,'$.firmCashBefore')-json_extract(NEW.activity_json,'$.firmCashAfter')=json_extract(NEW.activity_json,'$.firmCost') AND json_extract(NEW.activity_json,'$.firmStockAfter')-json_extract(NEW.activity_json,'$.firmStockBefore')=json_extract(NEW.activity_json,'$.outputUnits') AND json_extract(NEW.activity_json,'$.treasuryAfter')-json_extract(NEW.activity_json,'$.treasuryBefore')=2 AND ((json_extract(NEW.activity_json,'$.delivered')=1 AND json_extract(NEW.activity_json,'$.materialBefore')-json_extract(NEW.activity_json,'$.materialAfter')=1 AND json_extract(f.body,'$.material')=json_extract(NEW.activity_json,'$.materialAfter')) OR (json_extract(NEW.activity_json,'$.delivered')=0 AND EXISTS(SELECT 1 FROM society_entities src WHERE src.kind='firms' AND src.entity_id=CAST(json_extract(NEW.activity_json,'$.sourceIndex') AS TEXT) AND src.revision=NEW.world_version_after AND json_extract(src.body,'$.stock')=json_extract(NEW.activity_json,'$.sourceStockAfter') AND json_extract(src.body,'$.cash')=json_extract(NEW.activity_json,'$.sourceCashAfter') AND json_extract(NEW.activity_json,'$.sourceStockBefore')-json_extract(NEW.activity_json,'$.sourceStockAfter')=1 AND json_extract(NEW.activity_json,'$.sourceCashAfter')-json_extract(NEW.activity_json,'$.sourceCashBefore')=30))) AND NOT EXISTS(SELECT 1 FROM world63_npc_wage_reservation_releases z WHERE z.reservation_id=r.reservation_id)
 ); END`
];
async function context(db,q){
 const v=await readFormalNpcPrincipal(db,q,E);if(!v.ok||!v.nativeMarketAccount||!K(q.reservationId))return null;
 const r=await F(db,"SELECT * FROM world63_npc_wage_reservations WHERE principal_key=? AND reservation_id=?",v.principalKey,q.reservationId);
 if(!r||v.current.occupation?.assignmentId!==r.assignment_id||v.current.occupation.roleKey!=='base:0'||v.current.occupation.sector!==6||v.current.attendance?.assignmentId!==r.assignment_id||v.current.attendance.siteId!==r.site_id)return null;
 const head=await F(db,"SELECT 1 bad FROM users WHERE id=?",ACTOR);if(head)return null;
 return {v,r}
}
export async function executeFormalNpcRetailProduction(db,q,{readVerifiedMotion,readAcceptedTask}={},authority){
 if(authority!==formalNpcRetailProductionAuthority||typeof readVerifiedMotion!=='function'||typeof readAcceptedTask!=='function'||!K(q?.motionReceiptId)||!K(q?.acceptedTaskReceiptId))return fail('work-owner-authority');
 const c=await context(db,q);if(!c)return fail('actual-npc-role-or-reservation');
 const {v,r}=c,taskId='npc-bakery-task:'+await H([r.reservation_id,v.cid,v.generation,r.assignment_id]),receiptId='npc-bakery-receipt:'+await H([taskId]);
 const prior=await F(db,'SELECT task_id,receipt_id,activity_json FROM world63_formal_npc_retail_production_tasks WHERE task_id=?',taskId);if(prior)return {ok:true,replayed:true,taskId,receiptId,activity:JSON.parse(prior.activity_json),authorizesPay:false};
 if(v.current.attendance?.duty!=='on-duty'||v.worldMs<r.shift_start||v.worldMs>=r.shift_end)return fail('onsite-shift-required');
 const scope={epochId:v.epochId,epochAt:v.epochAt,cid:v.cid,generation:v.generation,ordinal:v.ordinal,assignmentId:r.assignment_id,siteId:r.site_id,reservationId:r.reservation_id,worldVersion:v.worldVersion,worldMs:v.worldMs};
 const motion=await readVerifiedMotion({...scope,receiptId:q.motionReceiptId});
 const exact=p=>p&&Object.keys(scope).every(k=>p[k]===scope[k]);
 if(!exact(motion)||motion.source!=='authoritative-scene'||motion.committed!==true||motion.collisionVerified!==true||motion.actualWorkstationPresence!==true||motion.receiptId!==q.motionReceiptId||!N(motion.sceneRevision))return fail('actual-workstation-presence-required');
 const consent=await readAcceptedTask({...scope,receiptId:q.acceptedTaskReceiptId,task:'bakery-original-production'});
 if(!exact(consent)||consent.source!=='formal-autonomous-npc-task-owner-v1'||consent.committed!==true||consent.accepted!==true||consent.receiptId!==q.acceptedTaskReceiptId||consent.task!=='bakery-original-production')return fail('accepted-actual-task-required');
 const snapshot=await readState(db);if(snapshot.version!==v.worldVersion||snapshot.state.now!==v.worldMs)return fail('world-changed');
 const f=snapshot.state.firms[Number(r.firm_key)];if(!f||f.sector!==6||jobAt(f,0)?.duty!=='烘烤面包'||jobAt(f,0).pay!==r.amount)return fail('actual-bakery-or-wage-contract-required');
 const beforeCash=f.cash,beforeStock=f.stock,beforeTreasury=snapshot.state.treasury;
 let result;try{result=performFormalNpcRetailProduction(snapshot.state,Number(r.firm_key),0)}catch{return fail('actual-original-production-unavailable')}
 const activity={...result,firmCashBefore:beforeCash,firmCashAfter:f.cash,firmStockBefore:beforeStock,firmStockAfter:f.stock,treasuryBefore:beforeTreasury,treasuryAfter:snapshot.state.treasury};
 const digest=await H(activity),version=v.worldVersion+1,command={type:'formalNpcRetailProduction',taskId,reservationId:r.reservation_id,cid:v.cid,generation:v.generation,assignmentId:r.assignment_id,siteId:r.site_id,activityDigest:digest};
 try{await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(ACTOR,receiptId,JSON.stringify(command),0,version,v.worldMs),...writeState(db,snapshot.state,version,snapshot.previous),db.prepare('INSERT INTO world63_formal_npc_retail_production_tasks VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(taskId,r.reservation_id,receiptId,v.principalKey,v.cid,v.generation,r.assignment_id,r.site_id,v.memberRevision,v.current.attendance.proofReceipt,q.motionReceiptId,q.acceptedTaskReceiptId,v.worldVersion,version,v.worldMs,JSON.stringify(activity),digest)]);
 return {ok:true,replayed:false,taskId,receiptId,activity,authorizesPay:false}}catch{return fail('production-atomic-conflict')}
}
// One zero-delta original work receipt after actual task and end of shift.
// #915 then independently verifies whole attendance and employer reservation
// before its true payroll settlement; this function cannot pay.
export async function completeFormalNpcRetailWork(db,q,authority){
 if(authority!==formalNpcRetailProductionAuthority)return fail('authority');
 const c=await context(db,q);if(!c)return fail('actual-role-or-reservation');
 const {v,r}=c;if(v.worldMs<r.shift_end||v.current.attendance.duty!=='off-duty')return fail('full-shift-not-ended');
 const task=await F(db,"SELECT t.* FROM world63_formal_npc_retail_production_tasks t JOIN society_receipts x ON x.actor=? AND x.request_id=t.receipt_id AND x.version=t.world_version_after AND x.delta=0 AND json_extract(x.command,'$.activityDigest')=t.activity_digest WHERE t.reservation_id=? AND t.principal_key=?",ACTOR,r.reservation_id,v.principalKey);
 if(!task||await H(JSON.parse(task.activity_json))!==task.activity_digest)return fail('actual-production-receipt-missing');
 const receiptId='npc-retail-work-complete:'+await H([task.task_id,task.activity_digest,r.shift_end]);
 const old=await F(db,'SELECT version,command FROM society_receipts WHERE actor=? AND request_id=?',ACTOR,receiptId);
 if(old)return {ok:true,replayed:true,receiptId,version:old.version,authorizesPay:false};
 const command={type:'formalNpcWorkComplete',reservationId:r.reservation_id,assignmentId:r.assignment_id,cid:v.cid,generation:v.generation,siteId:r.site_id,shiftStart:r.shift_start,shiftEnd:r.shift_end,activityDigest:task.activity_digest,completed:true,workUnits:JSON.parse(task.activity_json).outputUnits};
 const version=v.worldVersion+1;
 try{await db.batch([db.prepare("INSERT INTO society_receipts VALUES(CASE WHEN EXISTS(SELECT 1 FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=? AND revision=? AND state_hash=?) THEN ? ELSE NULL END,?,?,?,?,?)").bind(v.epochId,v.epochAt,v.ordinal,v.cid,v.generation,v.memberRevision,v.memberHash,ACTOR,receiptId,JSON.stringify(command),0,version,v.worldMs),db.prepare('UPDATE society_world SET version=? WHERE singleton=1 AND version=?').bind(version,v.worldVersion)]);return {ok:true,receiptId,version,authorizesPay:false}}catch{return fail('completion-cas')}
}
export function verifiedFormalNpcRetailWorkReader(db,authority){
 return async q=>{
 if(authority!==formalNpcRetailProductionAuthority)return null;
 const r=await F(db,"SELECT t.*,x.request_id work_receipt,x.version work_version,x.command work_command FROM world63_formal_npc_retail_production_tasks t JOIN world63_npc_wage_reservations r USING(reservation_id) JOIN society_receipts x ON x.actor=? AND x.delta=0 AND json_valid(x.command) AND json_extract(x.command,'$.type')='formalNpcWorkComplete' AND json_extract(x.command,'$.reservationId')=r.reservation_id AND json_extract(x.command,'$.activityDigest')=t.activity_digest WHERE r.reservation_id=? AND r.cid=? AND r.generation=? AND r.assignment_id=? AND r.site_id=? AND r.epoch_id=? AND r.epoch_at=? AND r.shift_start=? AND r.shift_end=? AND x.version<=?",ACTOR,q.reservationId,q.cid,q.generation,q.assignmentId,q.siteId,q.epochId,q.epochAt,q.shiftStart,q.shiftEnd,q.worldVersion);
 if(!r||await H(JSON.parse(r.activity_json))!==r.activity_digest)return null;
 return {source:'formal-committed-work-domain-owner-v1',verified:true,completed:true,reservationId:q.reservationId,actor:ACTOR,receiptId:r.work_receipt,version:r.work_version,activityDigest:r.activity_digest}
 }
}
