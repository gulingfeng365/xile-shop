-- Optional private academic overlay. Install only in the authorized,
-- dedicated pilot D1 after real academic and stationary work migrations.
-- No synthetic event insertion, cash, identity, or formal state writes.
DROP VIEW pop_pilot_work_classroom;
CREATE VIEW pop_pilot_work_classroom AS
 SELECT w.*,v.seq AS scene_seq,a.request_id AS arrival_receipt,k.request_id AS checkin_receipt,
  dh.world_version AS world_version,dh.scene_rev AS scene_rev,dh.world_ms AS world_ms,dh.motion_ms AS motion_ms,
  k.performed_at AS checked_in_at,min(w.shift_end,json_extract(l.course,'$.course.end')) AS post_until,
  'verified-active-classroom' AS post_kind
 FROM pop_pilot_work_held w
 JOIN pop_pilot_duty_head dh ON dh.epoch_id=w.epoch AND dh.scope='private-pop-duty-d1-v1'
 JOIN pop_pilot_scene_state v ON v.pilot_id=w.pilot_id AND v.epoch=w.epoch AND v.local_id=w.local_id
  AND v.actor_index=w.actor_index AND v.cid=w.cid AND v.generation=w.generation
 JOIN pop_pilot_academic_lessons l ON l.pilot_id=w.pilot_id AND l.epoch=w.epoch AND l.teacher_id=w.local_id
  AND l.teacher_cid=w.cid AND json_extract(l.course,'$.shiftStart')=w.shift_start
  AND json_extract(l.course,'$.teacherRole')='instructor' AND json_extract(l.course,'$.studentRole')='attendee'
  AND json_extract(l.course,'$.verified.ok')=1 AND json_extract(l.course,'$.verified.service')='lesson'
  AND json_extract(l.course,'$.verified.payable')=0 AND json_extract(l.course,'$.verified.completedShift')=0
  AND l.started_at>=w.shift_start AND l.started_at<=dh.world_ms
  AND json_extract(l.course,'$.course.start')=l.started_at AND json_extract(l.course,'$.course.end')=l.started_at+3600000
  AND dh.world_ms<json_extract(l.course,'$.course.end')
 JOIN pop_pilot_academic_actions a ON a.pilot_id=l.pilot_id AND a.epoch=l.epoch AND a.request_id=l.request_id
  AND a.op='lesson-start' AND a.teacher_id=w.local_id AND a.teacher_cid=w.cid
  AND a.teacher_gen=w.generation AND a.teacher_identity_rev=w.identity_rev
  AND a.lesson=l.course AND a.expected_teacher_seq+1=v.seq AND a.teacher_body=v.body
  AND a.expected_ms=l.started_at AND a.next_ms=l.started_at
 JOIN pop_pilot_academic_student st ON st.pilot_id=w.pilot_id AND st.epoch=w.epoch AND st.local_id=l.student_id AND st.cid=l.student_cid
  AND st.cid!=w.cid AND st.proof_revision=a.student_proof_rev AND st.seq=a.expected_student_seq
 JOIN pop_pilot_duty_binding b ON b.epoch_id=w.epoch AND b.actor_index=w.actor_index
  AND b.cid=w.cid AND b.generation=w.generation AND b.identity_rev=w.identity_rev
  AND b.assignment_id=w.assignment_id AND b.assignment_rev=w.assignment_rev AND b.role_key=w.role_key
  AND b.employer_id=w.employer_id AND b.employer_rev=w.contract_rev AND b.origin='authorized-local-placement'
 JOIN pop_pilot_duty_receipt k ON k.epoch_id=w.epoch AND k.actor_index=w.actor_index
  AND k.cid=w.cid AND k.generation=w.generation AND k.assignment_id=w.assignment_id AND k.assignment_rev=w.assignment_rev
  AND k.employer_id=w.employer_id AND k.employer_rev=w.contract_rev AND k.role_key=w.role_key
  AND k.shift_start=w.shift_start AND k.kind='checkin' AND k.performed_at<=l.started_at
 JOIN pop_pilot_duty_receipt svc ON svc.epoch_id=w.epoch AND svc.actor_index=w.actor_index AND svc.cid=w.cid
  AND svc.generation=w.generation AND svc.assignment_id=w.assignment_id AND svc.assignment_rev=w.assignment_rev
  AND svc.employer_id=w.employer_id AND svc.employer_rev=w.contract_rev AND svc.role_key=w.role_key
  AND svc.shift_start=w.shift_start AND svc.kind='service' AND svc.performed_at=l.started_at
  AND svc.request_id='academic:'||a.request_id AND svc.reference_key='lesson:'||json_extract(l.course,'$.reference')
 WHERE w.required_service='lesson' AND substr(w.desk_room,-2)=':1'
  AND json_extract(v.body,'$.phase')='teaching' AND json_extract(v.body,'$.academic.crossedDoors')=1
  AND json_extract(v.body,'$.room')=substr(w.desk_room,1,length(w.desk_room)-1)||'2'
  AND json_extract(v.body,'$.position[0]')=420 AND json_extract(v.body,'$.position[1]')=250
  AND json_extract(st.state,'$.phase')='arrived' AND json_extract(st.state,'$.crossedDoors')=3
  AND json_extract(st.state,'$.room')=json_extract(v.body,'$.room')
  AND json_extract(st.state,'$.position[0]')=193 AND json_extract(st.state,'$.position[1]')=248;

DROP VIEW pop_pilot_work_external_span;
CREATE VIEW pop_pilot_work_external_span AS
 SELECT w.pilot_id,w.epoch,w.local_id,w.actor_index,w.cid,w.generation,w.identity_rev,w.assignment_id,
  w.assignment_rev,w.employer_id,w.contract_rev,w.role_key,w.shift_id,w.shift_start,w.shift_end,
  x.expected_ms AS start_ms,x.next_ms AS end_ms,x.expected_world+1 AS world_version,
  x.expected_scene+1 AS clock_revision,'academic-span:'||x.request_id AS receipt_id
 FROM pop_pilot_work_held w JOIN pop_pilot_academic_actions x
  ON x.pilot_id=w.pilot_id AND x.epoch=w.epoch AND x.teacher_id=w.local_id
  AND x.teacher_cid=w.cid AND x.teacher_gen=w.generation AND x.teacher_identity_rev=w.identity_rev
  AND x.expected_ms>=w.shift_start AND x.next_ms<=w.shift_end
  AND x.next_ms=x.expected_ms+8000 AND x.next_motion=x.expected_motion+8000
 JOIN pop_pilot_duty_receipt k ON k.epoch_id=w.epoch AND k.actor_index=w.actor_index
  AND k.cid=w.cid AND k.generation=w.generation AND k.assignment_id=w.assignment_id AND k.assignment_rev=w.assignment_rev
  AND k.employer_id=w.employer_id AND k.employer_rev=w.contract_rev AND k.role_key=w.role_key
  AND k.shift_start=w.shift_start AND k.kind='checkin' AND k.performed_at<=x.expected_ms
 WHERE w.required_service='lesson'
  AND json_extract(x.teacher_body,'$.assignmentId')=w.assignment_id AND json_extract(x.teacher_body,'$.assignmentRevision')=w.assignment_rev
  AND json_extract(x.teacher_body,'$.employerId')=w.employer_id AND json_extract(x.teacher_body,'$.employerRevision')=w.contract_rev
  AND json_extract(x.teacher_body,'$.roleKey')=w.role_key AND (
   -- The student's 8-second physical steps don't move the instructor. Count
   -- only time in that prior proven desk state; never the later podium wait.
   (x.op='student-step' AND json_extract(x.teacher_body,'$.phase')='arrived'
    AND json_extract(x.teacher_body,'$.room')=w.desk_room
    AND json_extract(x.teacher_body,'$.position[0]')=w.desk_x AND json_extract(x.teacher_body,'$.position[1]')=w.desk_y
    AND json_extract(x.teacher_body,'$.seq')=x.expected_teacher_seq
    AND EXISTS(SELECT 1 FROM pop_pilot_scene_receipts p WHERE p.pilot_id=w.pilot_id AND p.epoch=w.epoch AND p.local_id=w.local_id
     AND p.cid=w.cid AND p.generation=w.generation AND p.identity_rev=w.identity_rev
     AND p.op='advance-commute' AND p.request_id=json_extract(x.teacher_body,'$.lastReceipt')
     AND p.next_ms<=k.performed_at AND p.expected_seq+1<=x.expected_teacher_seq
     AND json_remove(p.body,'$.seq')=json_remove(x.teacher_body,'$.seq'))
   ) OR
   -- Only a real advancing authorized in-building teacher route qualifies
   -- as an already-measured motion interval. Preparation and route stalls
   -- cannot silently fill holes, and nothing before first check-in counts.
   (x.op='teacher-step' AND json_extract(x.teacher_body,'$.seq')=x.expected_teacher_seq+1
    AND json_extract(x.teacher_body,'$.phase') IN ('teaching-transit','classroom-ready')
    AND EXISTS(SELECT 1 FROM pop_pilot_academic_actions p WHERE p.pilot_id=x.pilot_id AND p.epoch=x.epoch
     AND p.teacher_id=x.teacher_id AND p.teacher_cid=x.teacher_cid AND p.teacher_gen=x.teacher_gen
     AND p.teacher_identity_rev=x.teacher_identity_rev AND p.op IN ('teacher-prepare','teacher-step')
     AND p.expected_teacher_seq=x.expected_teacher_seq-1 AND p.next_ms=x.expected_ms
     AND (json_extract(x.teacher_body,'$.academic.walked')>json_extract(p.teacher_body,'$.academic.walked')
       OR json_extract(x.teacher_body,'$.academic.crossedDoors')>json_extract(p.teacher_body,'$.academic.crossedDoors')))
   )
  );


-- Exact native, persisted course and active instructor event. The course
-- itself is immutable; later legitimate end-of-shift clock does not erase it.
DROP VIEW pop_pilot_work_academic_event;
CREATE VIEW pop_pilot_work_academic_event AS
 SELECT w.pilot_id,w.epoch,w.local_id,w.shift_id,d.proof_key AS proof,d.performed_at AS performed_at
 FROM pop_pilot_work_held w
 JOIN pop_pilot_academic_lessons l ON l.pilot_id=w.pilot_id AND l.epoch=w.epoch AND l.teacher_id=w.local_id
  AND l.teacher_cid=w.cid AND json_extract(l.course,'$.shiftStart')=w.shift_start
  AND l.started_at>=w.shift_start AND l.started_at<w.shift_end
 JOIN pop_pilot_academic_actions a ON a.pilot_id=l.pilot_id AND a.epoch=l.epoch AND a.request_id=l.request_id
  AND a.op='lesson-start' AND a.teacher_id=w.local_id AND a.teacher_cid=w.cid
  AND a.teacher_gen=w.generation AND a.teacher_identity_rev=w.identity_rev
  AND a.expected_ms=l.started_at AND a.next_ms=l.started_at AND a.lesson=l.course
  AND json_extract(a.teacher_body,'$.assignmentId')=w.assignment_id
  AND json_extract(a.teacher_body,'$.assignmentRevision')=w.assignment_rev
  AND json_extract(a.teacher_body,'$.employerId')=w.employer_id
  AND json_extract(a.teacher_body,'$.employerRevision')=w.contract_rev
  AND json_extract(a.teacher_body,'$.roleKey')=w.role_key
  AND json_extract(a.teacher_body,'$.phase')='teaching'
 JOIN pop_pilot_academic_student st ON st.pilot_id=l.pilot_id AND st.epoch=l.epoch AND st.local_id=l.student_id
  AND st.cid=l.student_cid AND st.cid!=w.cid AND st.proof_revision=a.student_proof_rev
 JOIN pop_pilot_duty_receipt d ON d.epoch_id=w.epoch AND d.actor_index=w.actor_index AND d.cid=w.cid
  AND d.generation=w.generation AND d.assignment_id=w.assignment_id AND d.assignment_rev=w.assignment_rev
  AND d.employer_id=w.employer_id AND d.employer_rev=w.contract_rev AND d.role_key=w.role_key
  AND d.shift_start=w.shift_start AND d.kind='service' AND d.performed_at=l.started_at
  AND d.request_id='academic:'||l.request_id AND d.reference_key='lesson:'||json_extract(l.course,'$.reference')
  AND d.proof_key='teacher:'||l.request_id
 WHERE w.required_service='lesson' AND json_extract(l.course,'$.teacherRole')='instructor'
  AND json_extract(l.course,'$.studentRole')='attendee'
  AND json_extract(l.course,'$.course.start')=l.started_at AND json_extract(l.course,'$.course.end')=l.started_at+3600000
  AND json_extract(l.course,'$.verified.ok')=1 AND json_extract(l.course,'$.verified.service')='lesson'
  AND json_extract(l.course,'$.verified.performedAt')=l.started_at
  AND json_extract(l.course,'$.verified.payable')=0 AND json_extract(l.course,'$.verified.completedShift')=0;

CREATE TRIGGER pop_pilot_work_academic_actions_no_rewrite BEFORE UPDATE ON pop_pilot_academic_actions BEGIN
 SELECT RAISE(ABORT,'pilot_work_academic_action_immutable');
END;
CREATE TRIGGER pop_pilot_work_academic_actions_no_delete BEFORE DELETE ON pop_pilot_academic_actions BEGIN
 SELECT RAISE(ABORT,'pilot_work_academic_action_immutable');
END;
CREATE TRIGGER pop_pilot_work_academic_lesson_no_rewrite BEFORE UPDATE ON pop_pilot_academic_lessons BEGIN
 SELECT RAISE(ABORT,'pilot_work_academic_lesson_immutable');
END;
CREATE TRIGGER pop_pilot_work_academic_lesson_no_delete BEFORE DELETE ON pop_pilot_academic_lessons BEGIN
 SELECT RAISE(ABORT,'pilot_work_academic_lesson_immutable');
END;
