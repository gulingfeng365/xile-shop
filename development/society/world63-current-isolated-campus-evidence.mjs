// Current six independently archived synthetic campus stores only.
// Reuse #589 private readRecord authority bracket; never mount a route or
// claim a formal diploma/job/license or use production financial data.
import {readRecord,check,receiptId,sameLearner} from './world63-academic-service-evidence.mjs';
const scopeByIndex=['kindergarten-k','primary-38','secondary-39','secondary-44','vocational-44','research-51'].map(s=>'trial-campus-duty-'+s);
const tables=['pop_pilot_academic_actions','pop_pilot_academic_lessons','pop_pilot_academic_student','pop_pilot_campus_live_learner','pop_pilot_campus_receipt','pop_pilot_campus_seat','pop_pilot_campus_slot','pop_pilot_duty_binding','pop_pilot_duty_head','pop_pilot_duty_receipt','pop_pilot_economy_assert','pop_pilot_economy_head','pop_pilot_economy_receipts','pop_pilot_identity_proofs','pop_pilot_identity_receipts','pop_pilot_identity_records','pop_pilot_meta','pop_pilot_scene_receipts','pop_pilot_scene_state','pop_pilot_work_interval'];
const triggers=['pop_pilot_campus_seat_lock','pop_pilot_campus_validate','pop_pilot_campus_save','pop_pilot_campus_receipt_retain','pop_pilot_campus_receipt_immutable','pop_pilot_campus_booking_retain','pop_pilot_campus_booking_immutable','pop_pilot_campus_pay_open','pop_pilot_campus_pay_attend','pop_pilot_campus_live_verify','pop_pilot_campus_live_apply','pop_pilot_campus_live_retain','pop_pilot_campus_live_immutable'];
const list=a=>a.map(x=>"'"+x+"'").join(',');
const gate=`(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1')
 AND (SELECT count(*) FROM sqlite_master WHERE type='table' AND name IN (${list(tables)}))=${tables.length}
 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name NOT IN('_cf_metadata',${list(tables)}))
 AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN (${list(triggers)}))=${triggers.length}`;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const q=`SELECT c.slot,c.person,c.last_request,c.revision,l.lesson,l.request_id opened,
 a.request_id attended, z.request_id completed, u.route,u.request_id learner_arrival,
 k.request_id checkin,d.request_id duty,t.request_id teacher_arrival
 FROM pop_pilot_campus_slot c
 JOIN pop_pilot_academic_student s ON (s.pilot_id,s.epoch,s.cid)=(c.pilot_id,c.epoch,c.student_cid)
 JOIN pop_pilot_campus_receipt z ON (z.pilot_id,z.epoch,z.slot_id,z.request_id,z.expected_revision,z.after_slot,z.after_person)=(c.pilot_id,c.epoch,c.slot_id,c.last_request,c.revision-1,c.slot,c.person)
 JOIN pop_pilot_campus_receipt l ON (l.pilot_id,l.epoch,l.slot_id,l.student_cid,l.teacher_cid,l.expected_revision,l.request_id)=(c.pilot_id,c.epoch,c.slot_id,c.student_cid,c.teacher_cid,0,json_extract(c.slot,'$.book.openingId')) AND json_extract(l.intent,'$.action')='begin'
 JOIN pop_pilot_campus_seat b ON (b.pilot_id,b.epoch,b.slot_id,b.request_id,b.student_cid,b.teacher_cid)=(c.pilot_id,c.epoch,c.slot_id,l.request_id,c.student_cid,c.teacher_cid)
 JOIN pop_pilot_campus_receipt a ON (a.pilot_id,a.epoch,a.slot_id,a.student_cid,a.teacher_cid,a.expected_revision)=(c.pilot_id,c.epoch,c.slot_id,c.student_cid,c.teacher_cid,1) AND json_extract(a.intent,'$.action')='attend' AND json_extract(a.after_slot,'$.book.attendance')=json_extract(c.slot,'$.book.attendance')
 JOIN pop_pilot_campus_live_learner u ON (u.pilot_id,u.epoch,u.slot_id,u.student_cid)=(c.pilot_id,c.epoch,c.slot_id,c.student_cid) AND u.request_id=json_extract(l.lesson,'$.origin.studentArrival')
 JOIN pop_pilot_duty_receipt k ON k.epoch_id=c.epoch AND k.cid=c.teacher_cid AND k.kind='checkin' AND k.proof_key=json_extract(l.lesson,'$.origin.checkIn') AND k.assignment_id=json_extract(l.lesson,'$.origin.assignmentId') AND k.assignment_rev=json_extract(c.slot,'$.book.assignmentRevision') AND k.employer_rev=json_extract(c.slot,'$.book.employerRevision') AND k.shift_start=json_extract(c.slot,'$.book.shiftStart') AND k.role_key=json_extract(c.slot,'$.book.roleKey')
 JOIN pop_pilot_duty_receipt d ON d.epoch_id=k.epoch_id AND d.actor_index=k.actor_index AND d.cid=k.cid AND d.generation=k.generation AND d.assignment_id=k.assignment_id AND d.assignment_rev=k.assignment_rev AND d.employer_id=k.employer_id AND d.employer_rev=k.employer_rev AND d.shift_start=k.shift_start AND d.role_key=k.role_key AND d.kind='service' AND d.proof_key='teach:'||l.request_id AND d.reference_key='lesson:class:'||c.slot_id AND d.performed_at=l.expected_ms
 JOIN pop_pilot_scene_receipts t ON t.pilot_id=c.pilot_id AND t.epoch=c.epoch AND t.actor_index=k.actor_index AND t.cid=k.cid AND t.generation=k.generation AND t.op='advance-commute' AND t.next_ms<=k.performed_at AND json_extract(t.body,'$.phase')='arrived' AND json_extract(t.body,'$.room')=json_extract(c.slot,'$.room') AND json_extract(t.body,'$.position[0]')=json_extract(l.lesson,'$.origin.staff.x') AND json_extract(t.body,'$.position[1]')=json_extract(l.lesson,'$.origin.staff.y')
 WHERE c.pilot_id=? AND c.epoch=? AND c.slot_id=? AND s.local_id=? AND s.cid=? AND s.generation=? AND s.proof_id=? AND json_extract(c.slot,'$.book.phase')='complete'
 ORDER BY t.next_ms DESC LIMIT 1`;
const pair=`SELECT a.request_id opened,r.request_id finished FROM pop_pilot_campus_receipt a JOIN pop_pilot_campus_receipt r ON (r.pilot_id,r.epoch,r.slot_id,r.expected_revision,r.student_cid,r.teacher_cid)=(a.pilot_id,a.epoch,a.slot_id,a.expected_revision+1,a.student_cid,a.teacher_cid) AND json_extract(r.intent,'$.action')='answer'
 WHERE a.pilot_id=? AND a.epoch=? AND a.slot_id=? AND a.student_cid=? AND json_extract(a.intent,'$.action')=? AND json_extract(a.after_slot,'$.book.phase')=? AND json_extract(r.after_slot,'$.book.phase') IN ('graduation','complete')
 ORDER BY a.expected_revision DESC LIMIT 1`;
export async function readCurrentIsolatedCampusEvidence({db,scope,slot,purpose,readPermit}={}){
 const {pilotId,epoch,mode}=scope??{};if(!scopeByIndex.includes(pilotId)||epoch!=='synthetic.'+pilotId+'.v1'||mode!=='isolated-nonplayer-v1')return null;
 return readRecord({db,scope,slot,purpose,readPermit,gate,gateArgs:[pilotId,epoch],load:async({one,all,head,p})=>{
  const row=await one(q,pilotId,epoch,slot,p.id,p.cid,p.generation,p.enrollmentProof);check(row);
  const s=JSON.parse(row.slot),b=s.book,lesson=JSON.parse(row.lesson),r=JSON.parse(row.route),v=r.v,frames=r.frames;
  check(b.enrollmentProof===p.enrollmentProof&&sameLearner(b.learner,p)&&b.attendance?.start===b.startMs&&nat(b.attendance.end)&&b.attendance.end>b.attendance.start&&b.attendance.end<=head.worldMs&&lesson.event?.at===b.attendance.start&&lesson.event?.end===b.attendance.end&&lesson.event?.room===s.room&&lesson.verified?.ok===true&&sameLearner(lesson.performer,b.instructor));
  check(v?.phase==='arrived'&&v.room===s.room&&same(v.position,[lesson.origin.seat.x,lesson.origin.seat.y])&&Number.isFinite(v.walked)&&v.walked>0&&nat(v.crossedDoors)&&v.crossedDoors>0&&nat(r.arrivedAt)&&r.arrivedAt<=b.startMs&&Array.isArray(frames)&&frames.length>0&&frames.length<=512);
  let previous=null;for(const f of frames){check(nat(f.worldMs)&&nat(f.motionMs)&&nat(f.seq)&&(!previous||f.worldMs>previous.worldMs&&f.motionMs>previous.motionMs&&f.seq>previous.seq&&f.walked>=previous.walked));previous=f}
  check(previous.phase==='arrived'&&previous.room===v.room&&same(previous.position,v.position)&&previous.seq===v.seq&&previous.worldMs<r.arrivedAt);
  if(lesson.origin.underage)check(p.guardianApproved===true&&p.guardianReceipt==='consent:'+p.id&&nat(p.guardianExpiresAt)&&p.guardianExpiresAt>head.worldMs);
  const intervals=b.attendance.receipts;check(Array.isArray(intervals)&&intervals.length>0&&intervals.length<=24&&new Set(intervals).size===intervals.length);
  const work=await all(`SELECT request_id,start_ms,end_ms,cid,generation,assignment_rev,contract_rev,role_key,shift_start,checkin_receipt FROM pop_pilot_work_interval WHERE pilot_id=? AND epoch=? AND cid=? AND start_ms>=? AND start_ms<? ORDER BY start_ms LIMIT 25`,pilotId,epoch,s.book.instructor.cid,b.startMs,b.attendance.end);
  let cursor=b.startMs;check(work.length===intervals.length);for(let i=0;i<work.length;i++){const w=work[i];check(w.request_id===intervals[i]&&w.cid===b.instructor.cid&&w.generation===b.instructor.generation&&w.assignment_rev===b.assignmentRevision&&w.contract_rev===b.employerRevision&&w.role_key===b.roleKey&&w.shift_start===b.shiftStart&&w.checkin_receipt===row.checkin&&w.start_ms===cursor&&w.end_ms>cursor&&w.end_ms-w.start_ms<=600000);cursor=Math.min(w.end_ms,b.attendance.end)}check(cursor===b.attendance.end);
  let practice=null,qualification=null;const args=[pilotId,epoch,slot,p.cid];
  if(b.major!=null){const a=await one(pair,...args,'practice','practice');check(a&&b.practicalScore===100);practice={passed:true,grade:b.practicalScore,subject:b.major,opened:receiptId(a.opened),completed:receiptId(a.finished)}}
  if(b.graduated){const a=await one(pair,...args,'graduate','exam'),d=JSON.parse(row.person).students?.self?.diplomas?.find(x=>x.school===b.schoolIndex);check(a?.finished===row.last_request&&d&&d.score===b.eligibility?.score&&b.eligibility.grantsJob===false&&b.eligibility.grantsLicense===false);qualification={graduated:true,score:d.score,sector:b.eligibility.sector,specialtyCredit:b.eligibility.specialtyCredit,opened:receiptId(a.opened),completed:receiptId(a.finished)}}
  return {source:'current-six-campus-receipts-v1',course:{kind:b.kind,schoolIndex:b.schoolIndex,city:s.city??null,minutes:(b.attendance.end-b.attendance.start)/60000,homework:b.score,opened:receiptId(row.opened),attendance:receiptId(row.attended),completed:receiptId(row.completed)},scene:{learnerArrival:receiptId(row.learner_arrival),teacherArrival:receiptId(row.teacher_arrival),checkIn:receiptId(row.checkin),duty:receiptId(row.duty),intervals:intervals.map(receiptId)},practice,qualification};
 }});
}
