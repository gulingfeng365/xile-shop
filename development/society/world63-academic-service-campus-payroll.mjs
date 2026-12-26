// One private, already appointed instructor and one booked class. Delegate
// every reserve, time step, work seal and disbursement to the existing
// coordinator. Never accept an actor, wage, clock, pose or proof from UI.
import {createPilotPayrollCoordinator,payrollPilotScope} from './world63-occupation-pilot-payroll.mjs';
import {campusMarker} from './world63-academic-service-campus-d1.mjs';
import {campusVenue} from './world63-academic-service-campus-places.mjs';

const clockMode='approved-isolated-test-clock';
const operations=['hold-shift','advance-work','settle-wage'];
const no=()=>({ok:false,formal:false,paid:0,capabilities:[],code:'campus-payroll-unavailable'});
const check=ok=>{if(!ok)throw Error('campus payroll unavailable')};
const key=v=>typeof v==='string'&&/^[a-zA-Z0-9_.:-]{1,145}$/.test(v);
const same=(p,obj)=>Object.keys(obj).every(k=>p?.[k]===obj[k]);
const freeze=Object.freeze;
const gate=campusMarker+`
 AND EXISTS(SELECT 1 FROM sqlite_master WHERE type='view' AND name='pop_pilot_work_academic_event'
   AND instr(sql,'campus-duty-payroll-v1')>0)
 AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN
  ('pop_pilot_campus_pay_open','pop_pilot_campus_pay_attend','pop_pilot_work_validate',
   'pop_pilot_work_no_rewrite','pop_pilot_work_no_delete'))=5`;
const current=`SELECT a.slot,a.world_version,a.scene_rev,a.world_ms,a.motion_ms,a.economy_rev,
 a.teacher_id,a.teacher_cid,a.teacher_generation,a.identity_rev,a.role_key,a.employer_rev,a.assignment_rev,
 json_extract(a.person,'$.students.self.retry') retry_ms,
 (SELECT m.request_id FROM pop_pilot_campus_receipt m WHERE m.pilot_id=a.pilot_id AND m.epoch=a.epoch
   AND m.slot_id=a.slot_id AND m.request_id=a.last_request AND m.expected_revision=a.revision-1
   AND m.teacher_cid=a.teacher_cid AND m.student_cid=a.student_cid
   AND json_extract(m.intent,'$.action')='mark' AND json_extract(m.after_slot,'$.book.score')=0) returned_work,
 k.actor_index,k.assignment_id,k.shift_start,k.request_id checked,v.seq,
 json_extract(v.body,'$.room') room,json_extract(v.body,'$.position[0]') x,json_extract(v.body,'$.position[1]') y,
 json_extract(v.body,'$.crossedDoors') doors,
 EXISTS(SELECT 1 FROM pop_pilot_duty_receipt d WHERE d.epoch_id=k.epoch_id AND d.cid=k.cid
  AND d.actor_index=k.actor_index AND d.generation=k.generation AND d.role_key=k.role_key
  AND d.employer_id=k.employer_id AND d.employer_rev=k.employer_rev AND d.shift_start=k.shift_start
  AND d.assignment_id=k.assignment_id AND d.assignment_rev=k.assignment_rev AND d.kind='service'
  AND d.reference_key='lesson:class:'||a.slot_id AND d.performed_at=json_extract(a.slot,'$.startMs')
  AND d.proof_key='teach:'||json_extract(a.slot,'$.book.openingId')) taught
 FROM pop_pilot_campus_active a
 JOIN pop_pilot_duty_receipt k ON k.epoch_id=a.epoch AND k.cid=a.teacher_cid AND k.kind='checkin'
  AND k.generation=a.teacher_generation AND k.assignment_rev=a.assignment_rev AND k.role_key=a.role_key
  AND k.employer_id=json_extract(a.slot,'$.employerId') AND k.employer_rev=a.employer_rev
  AND k.performed_at=k.shift_start AND k.performed_at<=json_extract(a.slot,'$.startMs')
 JOIN pop_pilot_scene_state v ON v.pilot_id=a.pilot_id AND v.epoch=a.epoch AND v.local_id=a.teacher_id
  AND v.actor_index=k.actor_index AND v.cid=k.cid AND v.generation=k.generation
  AND json_extract(v.body,'$.assignmentId')=k.assignment_id AND json_extract(v.body,'$.assignmentRevision')=k.assignment_rev
  AND json_extract(v.body,'$.roleKey')=k.role_key AND json_extract(v.body,'$.phase')='arrived'
 JOIN pop_pilot_scene_receipts m ON m.pilot_id=a.pilot_id AND m.epoch=a.epoch AND m.local_id=v.local_id
  AND m.cid=k.cid AND m.generation=k.generation AND m.actor_index=k.actor_index AND m.identity_rev=a.identity_rev
  AND m.op='advance-commute' AND m.request_id=json_extract(v.body,'$.lastReceipt') AND m.next_ms<=k.shift_start
  AND json_remove(m.body,'$.seq')=json_remove(v.body,'$.seq')
 WHERE a.pilot_id=? AND a.epoch=? AND a.slot_id=? AND `+gate;

function eligible(c,op){
 const {head:h,target:t,slot:s,end,taught}=c,b=s.book,now=h.worldMs;
 if(op==='hold-shift')return now===t.shiftStart&&b.phase==='open'&&b.seats===1&&b.notebooks>=1&&
  (c.venue.major==null||b.placements>=1);
 // A teacher who actually taught and marked a failed assignment can
 // finish the shift once the school owner confirms dismissal against
 // the exact marking receipt. This cannot change the learner's result.
 const delivered=b.phase==='complete'||b.phase==='homework'&&b.score===0&&c.dismissed;
 if(op==='settle-wage')return taught&&delivered&&b.attendance?.end===end;
 if(op!=='advance-work')return false;
 if(now<s.startMs)return b.phase==='open'&&s.startMs-now>=600000;
 if(!taught)return false;
 if(now<end)return b.phase==='attending';
 // A failed defence can impose a wait in the original school owner.
 // The teacher stays on duty during that wait. Do not invent a second
 // clock or jump over the last opportunity to take the examination.
 const retry=b.phase==='graduation'&&Number.isSafeInteger(c.retryAt)&&now<c.retryAt&&now+600000<s.closeMs;
 return (retry||delivered)&&b.attendance?.end===end;
}

export function openCampusPayroll({db,scope,slotId,map,workplaces,readPermit}={}){
 const {pilotId,epoch,mode}=scope??{};
 check(key(pilotId)&&/^trial-campus-duty-[a-z]+-(?:K|\d+)$/.test(pilotId)&&epoch==='synthetic.'+pilotId+'.v1'&&
  mode==='isolated-nonplayer-v1'&&key(slotId)&&typeof readPermit==='function'&&db?.prepare&&db.batch);
 const base=[pilotId,epoch];
 async function context(action,requestId=null){
  const r=await db.prepare(current).bind(...base,slotId,...base).first();
  check(r);
  const slot=JSON.parse(r.slot),v=campusVenue(map,workplaces,slot.course);
  check(v&&pilotId==='trial-campus-duty-'+v.kind+'-'+(v.schoolIndex??'K')&&slot.open===true&&
   slot.approved===true&&slot.approvedCapacity===1&&slot.id===slotId&&slot.staff===v.staff.id&&
   slot.seat===v.student.id&&slot.room===v.room&&r.room===v.room&&r.x===v.staff.position[0]&&
   r.y===v.staff.position[1]&&r.doors===v.floor+1&&r.role_key===v.roleKey&&
   slot.startMs>=r.shift_start&&(slot.startMs-r.shift_start)%600000===0);
  const head=freeze({epochId:epoch,worldVersion:r.world_version,sceneRevision:r.scene_rev,worldMs:r.world_ms,
   motionMs:r.motion_ms,economyRevision:r.economy_rev});
  const target=freeze({pilotId,action,requestId,slotId,selection:r.teacher_id,actorIndex:r.actor_index,
   cid:r.teacher_cid,generation:r.teacher_generation,identityRevision:r.identity_rev,
   roleKey:v.roleKey,assignmentId:r.assignment_id,assignmentRevision:r.assignment_rev,employerId:slot.employerId,
   employerRevision:r.employer_rev,shiftStart:r.shift_start,stationId:slot.staff,seatId:slot.seat,
   checkInReceipt:r.checked,sceneSeq:r.seq});
  const grant=await readPermit(head,target);
  check(grant?.source==='authorized-campus-payroll'&&grant.approved===true&&grant.formal===false&&
   grant.synthetic===true&&grant.stationConfirmed===true&&grant.funded===true&&grant.qualified===true&&
   Number.isSafeInteger(grant.expiresAt)&&grant.expiresAt>head.worldMs&&key(grant.receipt)&&
   same(grant,head)&&same(grant,target));
  return {head,target,slot,venue:v,taught:r.taught===1,end:slot.startMs+v.minutes*60000,
   dismissed:key(r.returned_work)&&grant.dismissedAfterMark===r.returned_work,
   retryAt:r.retry_ms,receipt:grant.receipt,expiresAt:grant.expiresAt};
 }
 const stable=(a,b)=>same(a.head,b.head)&&same(a.target,b.target)&&a.receipt===b.receipt&&
  a.expiresAt===b.expiresAt&&a.dismissed===b.dismissed;
 function owner(c){
  const {target:t,head:h}=c;
  return createPilotPayrollCoordinator(db,{mode,pilotId,epoch,localIds:[t.selection],
   serverPrincipal:'server:'+pilotId,clockMode,
   authorize:async q=>{
    const proof=q?.proof;
    if(q.scope!==payrollPilotScope||q.pilotId!==pilotId||q.epoch!==epoch||q.action!==t.action||
     q.requestId!==t.requestId||q.selection!==t.selection||q.actorIndex!==t.actorIndex||
     q.assignmentRevision!==t.assignmentRevision||q.economyRevision!==h.economyRevision||
     !stable(c,await context(t.action,t.requestId)))return false;
    if(proof?.replay===true)return true;
    if(!eligible(c,t.action)||proof?.worldVersion!==h.worldVersion||proof.sceneRevision!==h.sceneRevision)return false;
    if(t.action==='hold-shift')return proof.shiftStartMs===t.shiftStart&&proof.shiftEndMs>=c.slot.closeMs;
    if(t.action==='advance-work')return proof.fromWorldMs===h.worldMs&&proof.toWorldMs>h.worldMs&&proof.toWorldMs<=c.expiresAt;
    return proof.payThisShiftOnly===true;
   }});
 }

 async function view(){
  try{
   const c=await context('view'),v=await owner(c).view(c.target.selection);
   check(v?.ok&&stable(c,await context('view')));
   return {...v,capabilities:v.capabilities.filter(op=>eligible(c,op))};
  }catch{return no()}
 }
 async function act(input){
  try{
   check(input&&Object.keys(input).sort().join(',')==='action,requestId'&&operations.includes(input.action)&&
    typeof input.requestId==='string'&&/^[a-zA-Z0-9._-]{8,56}$/.test(input.requestId));
   const {action,requestId}=input,c=await context(action,requestId);
   return await owner(c).operate({action,requestId,selection:c.target.selection});
  }catch{return no()}
 }
 // These are the teacher's immutable intervals, not proof that a pupil
 // attended. The employer still needs its independently witnessed learner
 // poses for each interval and the original confirmClass admission checks.
 async function teachingIntervals(){
  try{
   const c=await context('teaching-intervals'),{target:t,head:h,slot:s}=c;
   check(c.taught&&h.worldMs>=c.end&&s.book.phase==='attending');
   const result=await db.prepare(`SELECT request_id receiptId,start_ms startMs,min(end_ms,?) endMs,
    expected_world+1 worldVersion,expected_scene+1 sceneRevision FROM pop_pilot_work_interval
    WHERE pilot_id=? AND epoch=? AND local_id=? AND cid=? AND generation=? AND identity_rev=?
     AND assignment_id=? AND assignment_rev=? AND employer_id=? AND contract_rev=? AND role_key=?
     AND shift_start=? AND scene_seq=? AND checkin_receipt=? AND economy_rev=?
     AND start_ms>=? AND start_ms<? ORDER BY start_ms LIMIT 8`).bind(
     c.end,...base,t.selection,t.cid,t.generation,t.identityRevision,t.assignmentId,t.assignmentRevision,
     t.employerId,t.employerRevision,t.roleKey,t.shiftStart,t.sceneSeq,t.checkInReceipt,
     h.economyRevision,s.startMs,c.end).all();
   let at=s.startMs;
   const spans=result.results.map(r=>{
    check(r.startMs===at&&r.endMs>at&&r.endMs-at<=600000&&r.worldVersion<=h.worldVersion&&
     r.sceneRevision<=h.sceneRevision);
    at=r.endMs;return freeze({...r});
   });
   check(at===c.end&&stable(c,await context('teaching-intervals')));
   return freeze(spans);
  }catch{return null}
 }
 return freeze({view,act,teachingIntervals});
}
