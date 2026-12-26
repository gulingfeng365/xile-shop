// Private campus duty only. Rejoin the immutably sealed teaching event to
// the shared commute, check-in and service records. The independent scene
// owner must still be able to replay the original learner arrival and spans.
import {campusMarker,openCampusD1Store} from './world63-academic-service-campus-d1.mjs';
import {confirmClass} from './world63-academic-service-campus.mjs';
import {campusVenue} from './world63-academic-service-campus-places.mjs';
import {check,readRecord,sameLearner,receiptId} from './world63-academic-service-evidence.mjs';

const inPlace=(v,s)=>v?.station===s.id&&v.x===s.position[0]&&v.y===s.position[1];
const sequence=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const student=(v,s)=>sameLearner(v,s)&&v.enrollmentProof===s.enrollmentProof;
const statement=`SELECT c.slot,c.last_request,l.lesson,a.request_id attended,
 k.request_id checked,k.performed_at check_ms,d.request_id taught,t.request_id walked,
 t.next_ms arrived,json_extract(t.body,'$.crossedDoors') doors,json_extract(t.body,'$.walked') distance
 FROM pop_pilot_campus_slot c
 JOIN pop_pilot_campus_receipt l ON l.pilot_id=c.pilot_id AND l.epoch=c.epoch AND l.slot_id=c.slot_id
  AND l.expected_revision=0 AND l.student_cid=c.student_cid AND l.teacher_cid=c.teacher_cid
  AND l.request_id=json_extract(c.slot,'$.book.openingId') AND json_extract(l.intent,'$.action')='begin'
  AND l.expected_ms=json_extract(c.slot,'$.startMs')
 JOIN pop_pilot_campus_receipt a ON a.pilot_id=c.pilot_id AND a.epoch=c.epoch AND a.slot_id=c.slot_id
  AND a.expected_revision=1 AND a.student_cid=c.student_cid AND a.teacher_cid=c.teacher_cid
  AND json_extract(a.intent,'$.action')='attend' AND json_extract(a.after_slot,'$.book.phase')='homework'
  AND json_extract(a.after_slot,'$.book.attendance')=json_extract(c.slot,'$.book.attendance')
 JOIN pop_pilot_duty_receipt k ON k.epoch_id=c.epoch AND k.cid=c.teacher_cid
  AND k.actor_index=json_extract(l.lesson,'$.origin.actorIndex') AND k.generation=json_extract(c.slot,'$.book.instructor.generation')
  AND k.kind='checkin' AND k.reference_key='desk' AND k.proof_key=json_extract(l.lesson,'$.origin.checkIn')
  AND k.assignment_id=json_extract(l.lesson,'$.origin.assignmentId') AND k.assignment_rev=json_extract(c.slot,'$.book.assignmentRevision')
  AND k.employer_id=json_extract(c.slot,'$.employerId') AND k.employer_rev=json_extract(c.slot,'$.book.employerRevision')
  AND k.role_key=json_extract(c.slot,'$.authorizedRole') AND k.shift_start=json_extract(c.slot,'$.book.shiftStart')
  AND k.performed_at<=l.expected_ms
 JOIN pop_pilot_duty_receipt d ON d.epoch_id=c.epoch AND d.actor_index=k.actor_index AND d.cid=k.cid
  AND d.generation=k.generation AND d.assignment_id=k.assignment_id AND d.assignment_rev=k.assignment_rev
  AND d.employer_id=k.employer_id AND d.employer_rev=k.employer_rev AND d.shift_start=k.shift_start
  AND d.role_key=k.role_key AND d.kind='service' AND d.proof_key='teach:'||l.request_id
  AND d.reference_key='lesson:class:'||c.slot_id AND d.performed_at=l.expected_ms
 JOIN pop_pilot_scene_receipts t ON t.pilot_id=c.pilot_id AND t.epoch=c.epoch AND t.actor_index=k.actor_index
  AND t.cid=k.cid AND t.generation=k.generation AND t.local_id=json_extract(c.slot,'$.book.instructor.id')
  AND t.op='advance-commute' AND t.next_ms<=k.performed_at AND json_extract(t.body,'$.phase')='arrived'
  AND json_extract(t.body,'$.room')=json_extract(c.slot,'$.room')
  AND json_extract(t.body,'$.position[0]')=json_extract(l.lesson,'$.origin.staff.x')
  AND json_extract(t.body,'$.position[1]')=json_extract(l.lesson,'$.origin.staff.y')
 WHERE c.pilot_id=? AND c.epoch=? AND c.slot_id=? AND c.student_cid=?
 ORDER BY t.next_ms DESC LIMIT 1`;

// Look up the successful pair rather than assuming the first attempt passed.
const pair=`SELECT a.request_id opened,r.request_id finished FROM pop_pilot_campus_receipt a
 JOIN pop_pilot_campus_receipt r ON r.pilot_id=a.pilot_id AND r.epoch=a.epoch AND r.slot_id=a.slot_id
  AND r.expected_revision=a.expected_revision+1 AND r.student_cid=a.student_cid AND r.teacher_cid=a.teacher_cid
  AND json_extract(r.intent,'$.action')='answer'
 WHERE a.pilot_id=? AND a.epoch=? AND a.slot_id=? AND a.student_cid=?
  AND json_extract(a.intent,'$.action')=? AND json_extract(a.after_slot,'$.book.phase')=?
  AND json_extract(r.after_slot,'$.book.phase') IN ('graduation','complete')
 ORDER BY a.expected_revision DESC LIMIT 1`;

export async function readCampusEvidence({db,scope,slotId:slot,purpose,map,workplaces,readPermit,readSceneArchive}={}){
 const {pilotId,epoch,mode}=scope??{};
 if(!/^trial-campus-duty-[a-z]+-(?:K|\d+)$/.test(pilotId)||epoch!=='synthetic.'+pilotId+'.v1'||
   typeof readSceneArchive!=='function')return null;
 const local={pilotId,epoch,mode};
 return readRecord({db,scope:local,slot,purpose,readPermit,gate:campusMarker,gateArgs:[pilotId,epoch],
  load:async({one,head,p})=>{
   const api=openCampusD1Store(db,local,slot,()=>null);
   const transcript=await api.transcript(()=>p);
   check(transcript&&transcript.homework===100);
   const base=[pilotId,epoch,slot,p.cid],row=await one(statement,...base);
   const session=JSON.parse(row.slot),b=session.book,v=campusVenue(map,workplaces,session.course);
   const {origin:o,performer,event,verified}=JSON.parse(row.lesson);
   check(v&&pilotId==='trial-campus-duty-'+v.kind+'-'+(v.schoolIndex??'K')&&v.kind===transcript.kind&&
    v.major===transcript.major&&v.roleKey===session.authorizedRole&&v.room===session.room&&
    v.staff.id===session.staff&&v.student.id===session.seat&&session.id===slot&&
    b.enrollmentProof===p.enrollmentProof&&sameLearner(b.learner,p)&&session.revision>3&&
    o?.source==='campus-duty-v1'&&inPlace(o.staff,v.staff)&&inPlace(o.seat,v.student)&&
    (o.underage===false||o.underage===true&&p.guardianApproved===true&&receiptId(p.guardianReceipt)&&
     Number.isSafeInteger(p.guardianExpiresAt)&&p.guardianExpiresAt>head.worldMs));
   check(row.distance>0&&row.doors===v.floor+1&&row.arrived<=row.check_ms&&
    event?.room===v.room&&event.at===b.startMs&&event.end===b.attendance.end&&event.reference===b.lesson&&
    verified?.ok===true&&sameLearner(performer,b.instructor)&&performer.receiptId==='teach:'+b.openingId);
   const archive=await readSceneArchive(head,Object.freeze({slot,id:p.id,cid:p.cid,generation:p.generation,
    receipt:receiptId(o.studentArrival),opening:b.openingId,intervals:Object.freeze([...b.attendance.receipts])}));
   const arrival=archive?.arrival;
   check(student(arrival,p)&&arrival.source==='authoritative-scene'&&arrival.immutable===true&&
    arrival.epochId===epoch&&arrival.slot===slot&&arrival.receiptId===o.studentArrival&&
    arrival.city===v.city&&arrival.room===v.room&&inPlace(arrival,v.student)&&
    Number.isSafeInteger(arrival.at)&&arrival.at>0&&arrival.at<=b.startMs&&
    Number.isSafeInteger(arrival.age)&&arrival.age>=3&&arrival.age<=120&&o.underage===(arrival.age<18));
   if(o.underage){
    const g=arrival.guardian;
    check(g?.approved===true&&sameLearner(g,p)&&g.epochId===epoch&&g.slot===slot&&receiptId(g.receipt)&&
     Number.isSafeInteger(g.expiresAt)&&g.expiresAt>=b.startMs);
   }
   const attendance=confirmClass({head,slot:session,attendance:archive.attendance},v,b);
   check(attendance.end===event.end&&sequence(attendance.receipts,b.attendance.receipts));
   let practice=null,qualification=null;
   if(v.major!=null){
    const task=await one(pair,...base,'practice','practice');
    check(task&&transcript.practice===100&&session.book.placements===0);
    practice={opened:receiptId(task.opened),completed:receiptId(task.finished),subject:v.major,
     supervisorDuty:row.taught,passed:true,grade:transcript.practice};
   }
   if(transcript.graduated){
    const exam=await one(pair,...base,'graduate','exam');
    check(exam?.finished===row.last_request&&Number.isSafeInteger(transcript.grade)&&
     b.eligibility?.grantsJob===false&&b.eligibility.grantsLicense===false);
    qualification={graduated:true,exam:receiptId(exam.opened),completed:receiptId(exam.finished),
     score:transcript.grade,sector:b.eligibility.sector,specialtyCredit:transcript.specialtyCredit};
   }
   return {source:'campus-duty-v1',course:{kind:v.kind,schoolIndex:v.schoolIndex,city:v.city,room:v.room,
     opened:receiptId(b.openingId),completed:receiptId(row.last_request),start:event.at,end:event.end,
     attendance:receiptId(row.attended),minutes:transcript.minutes,homework:transcript.homework},
    scene:{learner:{arrival:o.studentArrival,at:arrival.at,...o.seat},
     instructor:{arrival:receiptId(row.walked),at:row.arrived,checkIn:receiptId(row.checked),
      duty:receiptId(row.taught),roleKey:v.roleKey,...o.staff},intervals:attendance.receipts},
    practice,qualification};
  }});
}
