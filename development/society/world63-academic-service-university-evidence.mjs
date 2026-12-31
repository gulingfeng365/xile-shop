// The original university v1 owner remains authoritative. Historical
// reviews must still work after the four held shifts have been paid and
// are therefore based on immutable service, route and interval receipts.
import {check,readRecord,receiptId} from './world63-academic-service-evidence.mjs';
import {academicScope,academicMarker,faculty,hall,lectureSeat,teacher,researchCampus} from './world63-academic-service-plan.mjs';
import {requirements,subjects} from '../../site/city2d-schools.js';

const {pilotId,epoch}=academicScope;
export const universitySlot='university:'+pilotId;
const desk=[420,250];
const at=(v,room,position)=>v.room===room&&v.x===position[0]&&v.y===position[1];
const place=(table,column)=>['room','position[0]','position[1]','phase','crossedDoors'].map((key,i)=>
 "json_extract("+table+"."+column+",'$."+key+"') "+['room','x','y','phase','doors'][i]).join(',');

const completed=`SELECT c.revision,c.body,c.last_request,s.seq FROM pop_pilot_academic_course c
 JOIN pop_pilot_academic_student s ON s.pilot_id=c.pilot_id AND s.epoch=c.epoch AND s.cid=c.student_cid
 JOIN pop_pilot_academic_log z ON z.pilot_id=c.pilot_id AND z.epoch=c.epoch AND z.student_cid=c.student_cid
  AND z.request_id=c.last_request AND z.expected_rev=c.revision-1 AND z.to_phase=c.phase AND z.after_body=c.body
 JOIN pop_pilot_academic_log w ON w.pilot_id=c.pilot_id AND w.epoch=c.epoch AND w.student_cid=c.student_cid
  AND w.op='walk-workshop' AND w.to_phase='workshop' AND w.student_motion=s.state AND w.student_seq+w.ticks=s.seq
 WHERE c.pilot_id=? AND c.epoch=? AND c.school_id=? AND c.phase='completed'
  AND c.seats=0 AND c.notebooks=0 AND c.placements=0 AND c.revision BETWEEN 12 AND 512
  AND s.local_id=? AND s.cid=? AND s.generation=? AND s.proof_id=?`;

const journey=`SELECT l.request_id id,l.op,l.role_key role,l.actor_id actor,l.actor_cid cid,l.student_seq seq,
 l.expected_rev rev,l.from_phase prev,l.to_phase next,l.expected_ms ms,l.ticks,
 CASE WHEN l.op='verify-practice' THEN json_extract(l.after_body,'$.person.students.self.major') END major,
 CASE WHEN l.op='verify-practice' THEN json_extract(l.after_body,'$.person.students.self.practice') END passed,
 ${place('l','student_motion')} FROM pop_pilot_academic_log l
 WHERE l.pilot_id=? AND l.epoch=? AND l.student_cid=? ORDER BY l.expected_rev LIMIT 513`;

const staff=`SELECT l.request_id id,d.request_id duty,k.request_id checked,p.request_id post,
 t.request_id arrival,p.expected_ms+p.ticks*8000 posted,${place('p','body')}
 FROM pop_pilot_academic_log l JOIN pop_pilot_duty_receipt d ON d.epoch_id=l.epoch
  AND d.request_id='study:'||l.request_id AND d.proof_key='study-receipt:'||l.request_id
  AND d.kind='service' AND d.performed_at=l.expected_ms AND d.cid=l.actor_cid AND d.role_key=l.role_key
  AND d.reference_key='study:'||l.op||':'||l.expected_rev
 JOIN pop_pilot_academic_post p ON p.epoch=l.epoch AND p.pilot_id=l.pilot_id AND p.cid=l.actor_cid
  AND p.local_id=l.actor_id AND p.role_key=l.role_key AND p.expected_ms+p.ticks*8000<=l.expected_ms
  AND json_extract(p.body,'$.assignmentId')=d.assignment_id AND json_extract(p.body,'$.assignmentRevision')=d.assignment_rev
  AND json_extract(p.body,'$.employerId')=d.employer_id AND json_extract(p.body,'$.employerRevision')=d.employer_rev
 JOIN pop_pilot_duty_receipt k ON k.epoch_id=l.epoch AND k.request_id=p.checkin AND k.kind='checkin'
  AND k.actor_index=d.actor_index AND k.cid=d.cid AND k.generation=d.generation
  AND k.assignment_id=d.assignment_id AND k.assignment_rev=d.assignment_rev AND k.shift_start=d.shift_start
  AND k.employer_id=d.employer_id AND k.employer_rev=d.employer_rev AND k.role_key=d.role_key
  AND k.performed_at=k.shift_start AND k.performed_at<=p.expected_ms
 JOIN pop_pilot_scene_receipts t ON t.pilot_id=l.pilot_id AND t.epoch=l.epoch AND t.request_id=p.arrival
  AND t.local_id=l.actor_id AND t.cid=l.actor_cid AND t.generation=d.generation
  AND t.op='advance-commute' AND json_extract(t.body,'$.phase')='arrived' AND t.next_ms<=k.performed_at
 WHERE l.pilot_id=? AND l.epoch=? AND l.student_cid=? ORDER BY l.expected_rev LIMIT 513`;

const lecture=`SELECT l.request_id id,k.request_id checked,d.request_id duty,m.request_id arrived,
 i.request_id span,i.start_ms start,i.end_ms end,${place('x','teacher_body')}
 FROM pop_pilot_academic_lessons l
 JOIN pop_pilot_academic_actions x ON x.pilot_id=l.pilot_id AND x.epoch=l.epoch AND x.request_id=l.request_id
  AND x.op='lesson-start' AND x.teacher_cid=l.teacher_cid AND x.teacher_id=l.teacher_id
  AND x.lesson=l.course AND x.expected_ms=l.started_at AND json_extract(x.teacher_body,'$.academic.crossedDoors')=1
 JOIN pop_pilot_duty_receipt d ON d.epoch_id=l.epoch AND d.cid=l.teacher_cid AND d.generation=x.teacher_gen
  AND d.kind='service' AND d.request_id='academic:'||l.request_id AND d.performed_at=l.started_at
  AND d.role_key='base:0' AND d.proof_key='teacher:'||l.request_id
  AND d.reference_key='lesson:'||json_extract(l.course,'$.reference')
 JOIN pop_pilot_duty_receipt k ON k.epoch_id=l.epoch AND k.cid=d.cid AND k.generation=d.generation
  AND k.actor_index=d.actor_index AND k.assignment_id=d.assignment_id AND k.assignment_rev=d.assignment_rev
  AND k.employer_id=d.employer_id AND k.employer_rev=d.employer_rev AND k.role_key=d.role_key
  AND k.kind='checkin' AND k.performed_at=k.shift_start AND k.shift_start=d.shift_start
 JOIN pop_pilot_academic_actions m ON m.pilot_id=l.pilot_id AND m.epoch=l.epoch AND m.teacher_cid=l.teacher_cid
  AND m.op='teacher-step' AND m.next_ms<=l.started_at AND json_extract(m.teacher_body,'$.phase')='classroom-ready'
  AND m.expected_teacher_seq+1=x.expected_teacher_seq AND m.teacher_gen=x.teacher_gen
  AND json_extract(m.teacher_body,'$.room')=json_extract(x.teacher_body,'$.room')
  AND json_extract(m.teacher_body,'$.position')=json_extract(x.teacher_body,'$.position')
 JOIN pop_pilot_work_interval i ON i.pilot_id=l.pilot_id AND i.epoch=l.epoch AND i.cid=d.cid
  AND i.local_id=l.teacher_id AND i.generation=d.generation AND i.actor_index=d.actor_index AND i.role_key=d.role_key
  AND i.assignment_id=d.assignment_id AND i.assignment_rev=d.assignment_rev AND i.checkin_receipt=k.request_id
  AND i.employer_id=d.employer_id AND i.contract_rev=d.employer_rev AND i.shift_start=d.shift_start
  AND i.arrival_receipt=x.request_id AND i.scene_seq=x.expected_teacher_seq+1
  AND i.start_ms>=l.started_at AND i.end_ms<=l.started_at+3600000
 WHERE l.pilot_id=? AND l.epoch=? AND l.student_cid=? AND l.student_id=? AND l.teacher_id=? AND l.started_at=?
  AND json_extract(l.course,'$.verified.ok')=1 AND json_extract(l.course,'$.verified.service')='lesson'
 ORDER BY i.start_ms LIMIT 7`;

const seat=`SELECT a.request_id arrival,a.next_ms at_ms,${place('a','student_body')}
 FROM pop_pilot_academic_actions a
 WHERE a.pilot_id=? AND a.epoch=? AND a.op='student-step' AND a.expected_student_seq+1=?
  AND json_extract(a.student_body,'$.localId')=? AND json_extract(a.student_body,'$.cid')=?
  AND json_extract(a.student_body,'$.generation')=? AND json_extract(a.student_body,'$.phase')='arrived'`;

function credential(body,p,site,archive){
 const e=body.enrollment,g=body.graduation,certificate=body.eligibility;
 for(const [r,op,reason] of [[e,body.enrollmentId,'school-enrollment'],[g,archive,'school-graduation']]){
  check(r?.epoch===epoch&&r.eventId===op&&r.cohortId===p.cid&&r.count===1&&r.synthetic===true&&
   r.formal===false&&r.populationDelta===0&&r.formalWorkersChanged===0&&r.paid===0&&r.reason===reason&&
   r.schooling?.schoolId===site.index&&r.schooling.mode==='full-time');
 }
 const s=body.person.students.self,d=s.diplomas[0];
 check(s.finished===true&&s.diplomas.length===1&&d.school===site.index&&d.major===7&&d.practice===true&&
  Number.isSafeInteger(d.score)&&d.score>=82&&d.score<=100&&e.schooling.state==='enrolled'&&
  g.schooling.state==='graduated'&&g.educationBefore===e.educationAfter&&g.educationAfter===20&&
  certificate.education===g.educationAfter&&certificate.sector===d.major&&certificate.specialty===subjects[d.major]&&
  !certificate.grantsLicense&&!certificate.grantsJob&&certificate.paid===0);
 const sector=certificate.sector,before=requirements({sector},0,{}),after=requirements({sector},0,body.person);
 check(certificate.requiredBefore===before.pass&&certificate.requiredAfter===after.pass&&
   certificate.specialtyCredit===after.specialty);
 return {graduated:true,completed:receiptId(archive),education:g.educationAfter,score:d.score,sector,
  specialtyCredit:after.specialty,requiredBefore:before.pass,requiredAfter:after.pass};
}

function route(r,room,doors){
 check(r.phase==='arrived'&&r.doors===doors&&at(r,room,desk)&&r.ticks>0);
 return {room,doors,x:r.x,y:r.y,arrival:receiptId(r.id),at:r.ms+r.ticks*8000};
}

export async function readUniversityEvidence({db,scope,purpose,readPermit}={}){
 if(!Object.keys(academicScope).every(k=>scope?.[k]===academicScope[k]))return null;
 return readRecord({db,scope:academicScope,purpose,slot:universitySlot,readPermit,gate:academicMarker,gateArgs:[],
  load:async({one,all,head,p})=>{
   const site=researchCampus(),base=[pilotId,epoch,p.cid];
   const row=await one(completed,pilotId,epoch,site.index,p.id,p.cid,p.generation,p.enrollmentProof);
   check(row);
   // Graduation clears the active major and practice flag. Verify both
   // against the archived diploma and the earlier supervisor's own event.
   const b=JSON.parse(row.body),s=b.person.students.self,a=b.attended,major=s.diplomas[0].major;
   check(b.admission?.age===25&&b.admission.school===site.index&&b.homeworkScore===100&&
    major===7&&s.coursework[5].practice===1&&s.coursework[5].attend===1&&
    b.placement.subject===subjects[major]&&a.end-a.start===3600000&&a.end<=head.worldMs);
   const actions=await all(journey,...base),stamps=await all(staff,...base);
   check(actions.length===row.revision&&stamps.length===actions.filter(r=>r.role!=='student').length);
   const signed=new Map();
   let phase='admission',ms=0;
   for(const [i,r] of actions.entries()){
    check(r.rev===i&&r.prev===phase&&r.ms>=ms&&r.ms<=head.worldMs);
    ms=r.ms+r.ticks*8000;phase=r.next;
    if(r.role==='student'){check(r.actor===p.id&&r.cid===p.cid);continue}
    const signer=faculty.find(v=>v.key===r.role),z=stamps.find(v=>v.id===r.id);
    check(signer&&z&&signer.localId===r.actor&&at(z,signer.room,signer.point)&&z.phase==='arrived');
    signed.set(r.id,{arrival:receiptId(z.arrival),checkIn:receiptId(z.checked),stationReceipt:receiptId(z.post),
     roleKey:r.role,room:z.room,x:z.x,y:z.y,duty:receiptId(z.duty),at:r.ms});
   }
   const get=(op,to)=>{const r=actions.find(x=>x.op===op&&x.next===to);check(r);return r};
   const start=get('enroll','lecture'),attend=get('attendance','homework'),grade=get('mark','travel');
   const campus=route(get('walk-campus','campus'),site.id+':1',6);
   const session=get('campus-class','stairs'),workshop=route(get('walk-workshop','workshop'),site.id+':2',7);
   const task=get('internship','practice'),proof=get('verify-practice','exam'),final=get('archive','completed');
   const answer=actions[proof.rev-1],defense=actions[final.rev-1],exam=actions[final.rev-2];
   check(start.id===b.enrollmentId&&start.ms===b.enrolledAt&&attend.id===a.receipt&&attend.ms>=a.end&&
    grade.rev>attend.rev&&session.ms>=campus.at&&task.ms>=workshop.at&&answer.rev>task.rev&&
    answer.prev==='practice'&&answer.next==='verify'&&proof.id===b.placement.receipt&&proof.ms===b.placement.verifiedAt&&
    proof.major===major&&proof.passed===1&&
    exam.op==='exam'&&defense.prev==='defense'&&defense.next==='archive'&&final.id===row.last_request);
   const intervals=await all(lecture,...base,p.id,teacher,a.start);
   check(intervals.length===6&&intervals.every((i,n)=>i.id===a.lesson&&i.phase==='teaching'&&
    at(i,hall,desk)&&i.start===a.start+n*600000&&i.end===i.start+600000));
   const initial=intervals[0],learner=await one(seat,pilotId,epoch,attend.seq,p.id,p.cid,p.generation);
   check(at(learner,hall,lectureSeat)&&learner.doors===3&&learner.at_ms<=a.start);
   const qualification=credential(b,p,site,row.last_request);
   return {source:'academic-university-v1',
    course:{kind:'university',city:site.city,room:hall,schoolIndex:site.index,opened:receiptId(a.lesson),
     completed:receiptId(row.last_request),start:a.start,end:a.end,minutes:60,attendance:receiptId(attend.id),
     homework:b.homeworkScore},
    scene:{learner:{arrival:receiptId(learner.arrival),at:learner.at_ms,x:learner.x,y:learner.y,doors:3},
     instructor:{arrival:receiptId(initial.arrived),checkIn:receiptId(initial.checked),duty:receiptId(initial.duty),
      roleKey:'base:0',x:initial.x,y:initial.y},intervals:intervals.map(i=>receiptId(i.span)),
     campus:{...campus,session:receiptId(session.id)},workshop,
     admission:signed.get(start.id),rollCall:signed.get(attend.id),assessment:signed.get(grade.id),
     supervisor:signed.get(proof.id),registry:signed.get(final.id)},
    practice:{opened:receiptId(task.id),submitted:receiptId(answer.id),completed:receiptId(proof.id),subject:major,
     supervisorDuty:signed.get(proof.id).duty,passed:true},
    qualification:{...qualification,exam:receiptId(exam.id),defense:receiptId(defense.id)}};
  }});
}
