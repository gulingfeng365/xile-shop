-- Only in an initially empty, private trial-campus-duty-* rehearsal.
-- Install after work, academic and campus schemas. No new account,
-- payroll ledger or time source. Public and previous campus DBs are not
-- eligible. The shared owner reserves and disburses all wages.
CREATE VIEW pop_pilot_work_academic_event AS
 -- campus-duty-payroll-v1
 SELECT w.pilot_id,w.epoch,w.local_id,w.shift_id,d.proof_key AS proof,d.performed_at AS performed_at
 FROM pop_pilot_work_held w
 JOIN pop_pilot_duty_receipt d ON d.epoch_id=w.epoch AND d.actor_index=w.actor_index
  AND d.cid=w.cid AND d.generation=w.generation AND d.assignment_id=w.assignment_id
  AND d.assignment_rev=w.assignment_rev AND d.employer_id=w.employer_id
  AND d.employer_rev=w.contract_rev AND d.role_key=w.role_key AND d.shift_start=w.shift_start
  AND d.kind='service' AND d.performed_at>=w.shift_start AND d.performed_at<w.shift_end
 JOIN pop_pilot_campus_receipt o ON o.pilot_id=w.pilot_id AND o.epoch=w.epoch AND o.teacher_cid=w.cid
  AND o.expected_revision=0 AND o.expected_ms=d.performed_at AND o.economy_rev=w.economy_rev
  AND json_extract(o.intent,'$.action')='begin' AND d.proof_key='teach:'||o.request_id
  AND d.reference_key='lesson:class:'||o.slot_id
  AND json_extract(o.lesson,'$.origin.source')='campus-duty-v1'
  AND json_extract(o.lesson,'$.origin.assignmentId')=w.assignment_id
  AND json_extract(o.lesson,'$.origin.actorIndex')=w.actor_index
  AND json_extract(o.lesson,'$.origin.staff.x')=w.desk_x AND json_extract(o.lesson,'$.origin.staff.y')=w.desk_y
  AND json_extract(o.lesson,'$.performer.receiptId')=d.proof_key
  AND json_extract(o.lesson,'$.performer.generation')=w.generation
  AND json_extract(o.lesson,'$.performer.assignmentRevision')=w.assignment_rev
  AND json_extract(o.lesson,'$.performer.employerId')=w.employer_id
  AND json_extract(o.lesson,'$.performer.employerRevision')=w.contract_rev
  AND json_extract(o.lesson,'$.performer.shiftStart')=w.shift_start
  AND json_extract(o.lesson,'$.performer.roleKey')=w.role_key
  AND json_extract(o.lesson,'$.event.room')=w.desk_room AND json_extract(o.lesson,'$.event.at')=d.performed_at
  AND json_extract(o.lesson,'$.event.end')<=w.shift_end
  AND json_extract(o.lesson,'$.verified.ok')=1 AND json_extract(o.lesson,'$.verified.service')='lesson'
  AND json_extract(o.lesson,'$.verified.completedShift')=0 AND json_extract(o.lesson,'$.verified.payable')=0
 JOIN pop_pilot_campus_seat s ON s.pilot_id=o.pilot_id AND s.epoch=o.epoch AND s.slot_id=o.slot_id
  AND s.teacher_cid=w.cid AND s.student_cid=o.student_cid AND s.student_cid!=s.teacher_cid
  AND s.request_id=o.request_id AND s.start_ms=d.performed_at
  AND s.staff=json_extract(o.after_slot,'$.staff') AND s.seat=json_extract(o.after_slot,'$.seat')
 JOIN pop_pilot_campus_receipt c ON c.pilot_id=o.pilot_id AND c.epoch=o.epoch AND c.slot_id=o.slot_id
  AND c.student_cid=o.student_cid AND c.teacher_cid=o.teacher_cid AND c.expected_revision=1
  AND c.economy_rev=w.economy_rev AND json_extract(c.intent,'$.action')='attend'
  AND c.expected_ms>=json_extract(o.lesson,'$.event.end')
  AND json_extract(c.after_slot,'$.book.openingId')=o.request_id
  AND json_extract(c.after_slot,'$.book.attendance.start')=s.start_ms
  AND json_extract(c.after_slot,'$.book.attendance.end')=json_extract(o.lesson,'$.event.end')
 WHERE w.required_service='lesson' AND w.pilot_id GLOB 'trial-campus-duty-*'
  AND w.epoch='synthetic.'||w.pilot_id||'.v1'
  AND json_extract(o.lesson,'$.event.end')>s.start_ms
  -- Only the portion of each signed duty interval concurrent with the
  -- class counts. Never convert the teacher's extra 5 minutes into study.
  AND (SELECT sum(min(i.end_ms,json_extract(o.lesson,'$.event.end'))-i.start_ms)
   FROM pop_pilot_work_interval i
   WHERE i.pilot_id=w.pilot_id AND i.epoch=w.epoch AND i.shift_id=w.shift_id
    AND i.actor_index=w.actor_index AND i.cid=w.cid AND i.generation=w.generation
    AND i.assignment_id=w.assignment_id AND i.assignment_rev=w.assignment_rev
    AND i.role_key=w.role_key AND i.employer_id=w.employer_id AND i.contract_rev=w.contract_rev
    AND i.start_ms>=s.start_ms AND i.start_ms<json_extract(o.lesson,'$.event.end')
    AND i.expected_world>o.expected_world AND i.expected_world<c.expected_world
    AND i.expected_scene>o.expected_scene AND i.expected_scene<c.expected_scene
    AND i.request_id IN (SELECT value FROM json_each(c.after_slot,'$.book.attendance.receipts'))
   )=json_extract(o.lesson,'$.event.end')-s.start_ms;
