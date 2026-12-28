-- New, explicitly marked, private D1 only. Apply after the unchanged
-- occupation pilot, academic, work and work-academic schemas. Never apply
-- to trial-city2, the production world, a school or any existing database.
CREATE TABLE pop_pilot_academic_course(
 pilot_id TEXT PRIMARY KEY CHECK(pilot_id='trial-academic-city2'),
 epoch TEXT NOT NULL CHECK(epoch='synthetic.pop.academic.city2.v1'),
 student_cid TEXT NOT NULL UNIQUE,school_id INTEGER NOT NULL CHECK(school_id=51),
 revision INTEGER NOT NULL DEFAULT 0,phase TEXT NOT NULL DEFAULT 'admission',
 seats INTEGER NOT NULL CHECK(seats IN (0,1)),notebooks INTEGER NOT NULL CHECK(notebooks IN (0,1)),
 placements INTEGER NOT NULL CHECK(placements IN (0,1)),
 body TEXT NOT NULL CHECK(json_valid(body)),last_request TEXT
) STRICT;

-- Verify the entire check-in including any wait at the single shared 1F
-- desk with the original work owner. Archive it before a *physical* move
-- to one of three occupied stations. This is not a second identity store.
CREATE TABLE pop_pilot_academic_post(
 request_id TEXT PRIMARY KEY,pilot_id TEXT NOT NULL REFERENCES pop_pilot_academic_course(pilot_id),
 epoch TEXT NOT NULL,local_id TEXT NOT NULL UNIQUE,cid TEXT NOT NULL UNIQUE,role_key TEXT NOT NULL UNIQUE,
 shift_id TEXT NOT NULL UNIQUE,checkin TEXT NOT NULL UNIQUE,arrival TEXT NOT NULL,
 expected_world INTEGER NOT NULL,expected_scene INTEGER NOT NULL,expected_ms INTEGER NOT NULL,
 expected_motion INTEGER NOT NULL,economy_rev INTEGER NOT NULL,ticks INTEGER NOT NULL CHECK(ticks BETWEEN 1 AND 6),
 from_body TEXT NOT NULL CHECK(json_valid(from_body)),body TEXT NOT NULL CHECK(json_valid(body))
) STRICT;
CREATE TRIGGER pop_pilot_academic_post_guard BEFORE INSERT ON pop_pilot_academic_post BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_work_desk d JOIN pop_pilot_scene_state s ON s.cid=d.cid AND s.local_id=d.local_id
   AND s.pilot_id=d.pilot_id AND s.epoch=d.epoch AND s.body=NEW.from_body AND s.seq=d.scene_seq
  WHERE d.pilot_id=NEW.pilot_id AND d.epoch=NEW.epoch AND d.local_id=NEW.local_id AND d.cid=NEW.cid
   AND d.role_key=NEW.role_key AND d.checkin_receipt=NEW.checkin AND d.arrival_receipt=NEW.arrival
   AND d.shift_id=NEW.shift_id AND d.shift_start=NEW.expected_ms AND d.world_ms=d.shift_start
   AND d.employer_id='pilot:trial-academic-city2:university' AND d.desk_room='district-2-5:1'
   AND d.desk_x=420 AND d.desk_y=250 AND d.checked_in_at=d.shift_start
   AND d.world_version=NEW.expected_world AND d.scene_rev=NEW.expected_scene AND d.motion_ms=NEW.expected_motion
   AND d.economy_rev=NEW.economy_rev AND NOT EXISTS(SELECT 1 FROM pop_pilot_academic_actions)
   AND json_extract(NEW.body,'$.cid')=s.cid AND json_extract(NEW.body,'$.phase')='arrived'
   AND json_extract(NEW.body,'$.localId')=NEW.local_id AND json_extract(NEW.body,'$.lastReceipt')=NEW.request_id
   AND json_extract(NEW.body,'$.roleKey')=NEW.role_key AND json_extract(NEW.body,'$.seq')=s.seq+NEW.ticks
   AND json_extract(NEW.body,'$.walked')>json_extract(s.body,'$.walked')
   AND CASE NEW.role_key
    WHEN 'base:3' THEN json_extract(NEW.body,'$.position')='[166,236]' AND json_extract(NEW.body,'$.room')='district-2-5:1'
     AND json_extract(NEW.body,'$.crossedDoors')=2
    WHEN 'base:2' THEN json_extract(NEW.body,'$.position')='[616,258]' AND json_extract(NEW.body,'$.room')='district-2-5:2'
     AND json_extract(NEW.body,'$.crossedDoors')=3
    WHEN 'extra:assistant-teacher' THEN json_extract(NEW.body,'$.position')='[298,225]' AND json_extract(NEW.body,'$.room')='district-2-5:2'
     AND json_extract(NEW.body,'$.crossedDoors')=3
    ELSE 0 END
 ) THEN RAISE(ABORT,'academic desk transfer requires verified attendance') END;
END;
CREATE TRIGGER pop_pilot_academic_post_move AFTER INSERT ON pop_pilot_academic_post BEGIN
 DELETE FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND cid=NEW.cid
  AND local_id=NEW.local_id AND body=NEW.from_body;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'academic desk transfer lost') END;
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1,
  world_ms=world_ms+NEW.ticks*8000,motion_ms=motion_ms+NEW.ticks*8000 WHERE epoch_id=NEW.epoch;
END;
CREATE TRIGGER pop_pilot_academic_post_once BEFORE INSERT ON pop_pilot_scene_receipts
 WHEN EXISTS(SELECT 1 FROM pop_pilot_academic_post WHERE cid=NEW.cid)
 OR (NEW.op='start-commute' AND EXISTS(SELECT 1 FROM pop_pilot_scene_state))
 BEGIN SELECT RAISE(ABORT,'academic desk occupied'); END;
CREATE TRIGGER pop_pilot_academic_post_immutable BEFORE UPDATE ON pop_pilot_academic_post BEGIN SELECT RAISE(ABORT,'academic post immutable'); END;
CREATE TRIGGER pop_pilot_academic_post_retain BEFORE DELETE ON pop_pilot_academic_post BEGIN SELECT RAISE(ABORT,'academic post immutable'); END;
CREATE VIEW pop_pilot_academic_station AS
 SELECT w.*,p.request_id AS post_request,p.expected_world,p.checkin,p.body
 FROM pop_pilot_work_held w JOIN pop_pilot_academic_post p ON p.pilot_id=w.pilot_id AND p.epoch=w.epoch
  AND p.cid=w.cid AND p.local_id=w.local_id AND p.shift_id=w.shift_id AND p.role_key=w.role_key
 JOIN pop_pilot_duty_binding b ON b.epoch_id=w.epoch AND b.actor_index=w.actor_index AND b.cid=w.cid
  AND b.generation=w.generation AND b.identity_rev=w.identity_rev AND b.assignment_id=w.assignment_id
  AND b.assignment_rev=w.assignment_rev AND b.employer_id=w.employer_id AND b.employer_rev=w.contract_rev
  AND b.role_key=w.role_key AND b.shift_group=w.shift_group AND b.origin='authorized-local-placement'
 JOIN pop_pilot_duty_receipt d ON d.epoch_id=b.epoch_id AND d.actor_index=b.actor_index AND d.cid=b.cid
  AND d.generation=b.generation AND d.assignment_id=b.assignment_id AND d.assignment_rev=b.assignment_rev
  AND d.employer_id=b.employer_id AND d.employer_rev=b.employer_rev AND d.role_key=b.role_key
  AND d.kind='checkin' AND d.request_id=p.checkin AND d.performed_at=w.shift_start AND d.shift_start=w.shift_start
 WHERE json_extract(p.body,'$.assignmentId')=w.assignment_id AND json_extract(p.body,'$.assignmentRevision')=w.assignment_rev
  AND json_extract(p.body,'$.employerId')=w.employer_id AND json_extract(p.body,'$.employerRevision')=w.contract_rev;

-- A native lesson-start receipt is insufficient for attendance or grading.
-- Require the unaltered 2F instructor pose, the same contract and six actual
-- ten-minute teaching intervals covering the full original 60-minute lesson.
CREATE VIEW pop_pilot_academic_review AS
 SELECT w.*,s.seq AS scene_seq,x.request_id AS arrival_receipt,d.request_id AS checkin_receipt,
  h.world_version,h.scene_rev,h.world_ms,h.motion_ms,d.performed_at AS checked_in_at,
  w.shift_end AS post_until,'verified-post-class-review' AS post_kind
 FROM pop_pilot_work_held w JOIN pop_pilot_duty_head h ON h.epoch_id=w.epoch AND h.scope='private-pop-duty-d1-v1'
 JOIN pop_pilot_work_academic_event e ON e.pilot_id=w.pilot_id AND e.epoch=w.epoch
  AND e.local_id=w.local_id AND e.shift_id=w.shift_id
 JOIN pop_pilot_academic_lessons l ON l.teacher_cid=w.cid AND l.pilot_id=w.pilot_id AND l.epoch=w.epoch
  AND l.started_at=e.performed_at AND h.world_ms>=l.started_at+3600000
 JOIN pop_pilot_academic_actions x ON x.request_id=l.request_id AND x.op='lesson-start' AND x.teacher_cid=w.cid
 JOIN pop_pilot_scene_state s ON s.cid=w.cid AND s.generation=w.generation AND s.local_id=w.local_id
  AND s.body=x.teacher_body AND s.seq=x.expected_teacher_seq+1
  AND json_extract(s.body,'$.room')='district-2-5:2' AND json_extract(s.body,'$.position')='[420,250]'
 JOIN pop_pilot_duty_receipt d ON d.epoch_id=w.epoch AND d.actor_index=w.actor_index AND d.cid=w.cid
  AND d.generation=w.generation AND d.assignment_id=w.assignment_id AND d.assignment_rev=w.assignment_rev
  AND d.employer_id=w.employer_id AND d.employer_rev=w.contract_rev AND d.shift_start=w.shift_start
  AND d.role_key=w.role_key AND d.kind='checkin' AND d.performed_at=w.shift_start
 WHERE w.role_key='base:0' AND (SELECT count(*) FROM pop_pilot_work_interval i
  WHERE i.pilot_id=w.pilot_id AND i.epoch=w.epoch AND i.shift_id=w.shift_id AND i.cid=w.cid AND i.scene_seq=s.seq
   AND i.start_ms>=l.started_at AND i.end_ms<=l.started_at+3600000 AND i.end_ms-i.start_ms=600000
   AND (i.start_ms-l.started_at)%600000=0)=6;
DROP VIEW pop_pilot_work_position;
CREATE VIEW pop_pilot_work_position AS
 SELECT * FROM pop_pilot_work_desk UNION ALL SELECT * FROM pop_pilot_work_classroom
 UNION ALL SELECT * FROM pop_pilot_academic_review;

CREATE TABLE pop_pilot_academic_log(
 request_id TEXT PRIMARY KEY,op TEXT NOT NULL,pilot_id TEXT NOT NULL REFERENCES pop_pilot_academic_course(pilot_id),
 epoch TEXT NOT NULL,actor_id TEXT NOT NULL,actor_cid TEXT NOT NULL,role_key TEXT NOT NULL,
 student_cid TEXT NOT NULL,student_seq INTEGER NOT NULL,expected_world INTEGER NOT NULL,expected_scene INTEGER NOT NULL,
 expected_ms INTEGER NOT NULL,expected_motion INTEGER NOT NULL,economy_rev INTEGER NOT NULL,expected_rev INTEGER NOT NULL UNIQUE,
 from_phase TEXT NOT NULL,to_phase TEXT NOT NULL,after_body TEXT NOT NULL CHECK(json_valid(after_body)),
 ticks INTEGER NOT NULL CHECK(ticks BETWEEN 0 AND 4),
 student_motion TEXT CHECK(student_motion IS NULL OR (json_valid(student_motion) AND length(student_motion)<160000))
) STRICT;
CREATE TRIGGER pop_pilot_academic_course_guard BEFORE INSERT ON pop_pilot_academic_log BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_academic_course c JOIN pop_pilot_academic_student s ON s.cid=c.student_cid
   AND s.pilot_id=c.pilot_id AND s.epoch=c.epoch AND s.seq=NEW.student_seq
  JOIN pop_pilot_duty_head h ON h.epoch_id=c.epoch AND h.scope='private-pop-duty-d1-v1'
  JOIN pop_pilot_economy_head m ON m.pilot_id=c.pilot_id AND m.epoch=c.epoch AND m.revision=NEW.economy_rev
  WHERE c.pilot_id=NEW.pilot_id AND c.epoch=NEW.epoch AND s.cid=NEW.student_cid
   AND h.world_version=NEW.expected_world AND h.scene_rev=NEW.expected_scene AND h.world_ms=NEW.expected_ms
   AND h.motion_ms=NEW.expected_motion AND c.revision=NEW.expected_rev AND c.phase=NEW.from_phase
   AND (SELECT count(*) FROM pop_pilot_academic_station w WHERE h.world_ms>=w.shift_start AND h.world_ms<w.shift_end)=3
   AND ((NEW.role_key='student' AND NEW.actor_id=s.local_id AND NEW.actor_cid=s.cid) OR EXISTS(
    SELECT 1 FROM pop_pilot_academic_station w WHERE w.cid=NEW.actor_cid AND w.local_id=NEW.actor_id AND w.role_key=NEW.role_key))
   AND ((NEW.op='enroll' AND NEW.role_key='base:3' AND c.phase='admission' AND c.seats=1 AND s.seq=-1
      AND EXISTS(SELECT 1 FROM pop_pilot_work_desk WHERE role_key='base:0'))
     OR (NEW.op!='enroll' AND EXISTS(SELECT 1 FROM pop_pilot_academic_review r
      WHERE r.epoch=c.epoch AND h.world_ms<r.shift_end)))
   AND CASE c.phase
    WHEN 'admission' THEN NEW.op='enroll' AND NEW.to_phase='lecture'
    WHEN 'lecture' THEN NEW.op='attendance' AND NEW.role_key='extra:assistant-teacher' AND NEW.to_phase='homework'
     AND json_extract(s.state,'$.room')='district-2-5:2' AND json_extract(s.state,'$.position')='[193,248]'
     AND json_extract(s.state,'$.crossedDoors')=3 AND json_extract(s.state,'$.phase')='arrived'
     AND EXISTS(SELECT 1 FROM pop_pilot_academic_actions a WHERE a.op='student-step' AND a.student_body=s.state)
    WHEN 'homework' THEN NEW.op IN('homework-a','homework-b','homework-c') AND NEW.role_key='student'
     AND c.notebooks>0 AND NEW.to_phase='grade'
    WHEN 'grade' THEN NEW.op='mark' AND NEW.role_key='extra:assistant-teacher' AND NEW.to_phase IN('travel','revise')
    WHEN 'revise' THEN NEW.op IN('homework-a','homework-b','homework-c') AND NEW.role_key='student' AND NEW.to_phase='grade'
    WHEN 'travel' THEN NEW.op='walk-campus' AND NEW.role_key='student' AND NEW.to_phase IN('travel','campus')
    WHEN 'campus' THEN NEW.op='campus-class' AND NEW.role_key='student' AND NEW.to_phase='stairs'
     AND json_extract(s.state,'$.room')='road-907301348:1' AND json_extract(s.state,'$.position')='[420,250]'
     AND json_extract(s.state,'$.phase')='arrived' AND json_extract(s.state,'$.crossedDoors')=6
    WHEN 'stairs' THEN NEW.op='walk-workshop' AND NEW.role_key='student' AND NEW.to_phase IN('stairs','workshop')
    WHEN 'workshop' THEN NEW.op='internship' AND NEW.role_key='student' AND c.placements=1 AND NEW.to_phase='practice'
     AND json_extract(s.state,'$.room')='road-907301348:2' AND json_extract(s.state,'$.position')='[420,250]'
     AND json_extract(s.state,'$.phase')='arrived' AND json_extract(s.state,'$.crossedDoors')=7
    WHEN 'practice' THEN NEW.op IN('practice-a','practice-b','practice-c') AND NEW.role_key='student'
     AND NEW.to_phase IN('retry','verify')
    WHEN 'retry' THEN NEW.op='repeat-practice' AND NEW.role_key='student' AND NEW.to_phase='practice'
    WHEN 'verify' THEN NEW.op='verify-practice' AND NEW.role_key='base:2' AND NEW.to_phase='exam'
    WHEN 'exam' THEN NEW.op='exam' AND NEW.role_key='student' AND NEW.to_phase='defense'
    WHEN 'defense' THEN NEW.op IN('defense-a','defense-b','defense-c') AND NEW.role_key='student'
     AND NEW.to_phase IN('exam','archive')
    WHEN 'archive' THEN NEW.op='archive' AND NEW.role_key='base:3' AND NEW.to_phase='completed'
     AND json_extract(c.body,'$.person.students.self.finished')=1
     AND json_extract(c.body,'$.person.students.self.diplomas[0].school')=51
     AND json_extract(c.body,'$.person.students.self.diplomas[0].practice')=1
     AND json_extract(NEW.after_body,'$.graduation.schooling.state')='graduated'
    ELSE 0 END
 ) THEN RAISE(ABORT,'academic requirements changed') END;
 SELECT CASE WHEN NEW.op IN('walk-campus','walk-workshop') AND (NEW.ticks=0 OR NEW.student_motion IS NULL
  OR json_extract(NEW.student_motion,'$.seq') IS NOT NEW.student_seq+NEW.ticks
  OR json_extract(NEW.student_motion,'$.cid') IS NOT NEW.student_cid
  OR json_extract(NEW.student_motion,'$.lastReceipt') IS NOT NEW.request_id)
  OR NEW.op NOT IN('walk-campus','walk-workshop') AND (NEW.ticks!=0 OR NEW.student_motion IS NOT NULL)
  THEN RAISE(ABORT,'unverified academic motion') END;
END;
CREATE TRIGGER pop_pilot_academic_course_commit AFTER INSERT ON pop_pilot_academic_log BEGIN
 INSERT INTO pop_pilot_duty_receipt
 SELECT epoch,'study:'||NEW.request_id,actor_index,cid,generation,assignment_id,assignment_rev,employer_id,contract_rev,
  role_key,shift_start,'service','study:'||NEW.op||':'||NEW.expected_rev,'study-receipt:'||NEW.request_id,NEW.expected_ms
 FROM pop_pilot_academic_station WHERE cid=NEW.actor_cid AND role_key=NEW.role_key;
 SELECT CASE WHEN changes()!=(NEW.role_key!='student') THEN RAISE(ABORT,'academic duty proof lost') END;
 UPDATE pop_pilot_academic_student SET seq=seq+NEW.ticks,state=NEW.student_motion
 WHERE cid=NEW.student_cid AND NEW.ticks>0 AND seq=NEW.student_seq;
 UPDATE pop_pilot_academic_course SET revision=revision+1,phase=NEW.to_phase,body=NEW.after_body,last_request=NEW.request_id,
  seats=seats-(NEW.op='enroll'),notebooks=notebooks-(NEW.from_phase='homework'),placements=placements-(NEW.op='internship')
 WHERE pilot_id=NEW.pilot_id;
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1,
  world_ms=world_ms+NEW.ticks*8000,motion_ms=motion_ms+NEW.ticks*8000 WHERE epoch_id=NEW.epoch;
END;
CREATE TRIGGER pop_pilot_academic_log_immutable BEFORE UPDATE ON pop_pilot_academic_log BEGIN SELECT RAISE(ABORT,'academic event immutable'); END;
CREATE TRIGGER pop_pilot_academic_log_retain BEFORE DELETE ON pop_pilot_academic_log BEGIN SELECT RAISE(ABORT,'academic event immutable'); END;
CREATE TRIGGER pop_pilot_academic_enrolled BEFORE INSERT ON pop_pilot_academic_actions
 WHEN NOT EXISTS(SELECT 1 FROM pop_pilot_academic_course WHERE phase='lecture' AND seats=0)
 OR EXISTS(SELECT 1 FROM pop_pilot_academic_lessons) BEGIN SELECT RAISE(ABORT,'not an open enrolled lesson'); END;

-- Capture real, simultaneous duty at immutable posts on each owner-signed
-- clock transition. A raw timestamp change or attendance snapshot is never
-- a work interval. Missing intervals fail closed in the existing pay owner.
CREATE TABLE pop_pilot_academic_frame(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,local_id TEXT NOT NULL,actor_index INTEGER NOT NULL,
 cid TEXT NOT NULL,generation INTEGER NOT NULL,identity_rev INTEGER NOT NULL,assignment_id TEXT NOT NULL,
 assignment_rev INTEGER NOT NULL,employer_id TEXT NOT NULL,contract_rev INTEGER NOT NULL,role_key TEXT NOT NULL,
 shift_id TEXT NOT NULL,shift_start INTEGER NOT NULL,shift_end INTEGER NOT NULL,start_ms INTEGER NOT NULL,
 end_ms INTEGER NOT NULL,world_version INTEGER NOT NULL,clock_revision INTEGER NOT NULL,receipt_id TEXT NOT NULL UNIQUE,
 PRIMARY KEY(shift_id,start_ms), CHECK(start_ms>=shift_start AND end_ms<=shift_end AND end_ms>start_ms AND end_ms-start_ms<=600000)
) STRICT;
CREATE TRIGGER pop_pilot_academic_frame_capture AFTER UPDATE OF world_ms ON pop_pilot_duty_head
 WHEN NEW.world_ms>OLD.world_ms AND NEW.world_ms-OLD.world_ms<=600000
 AND NEW.world_version=OLD.world_version+1 AND NEW.scene_rev=OLD.scene_rev+1 BEGIN
 INSERT INTO pop_pilot_academic_frame
 SELECT w.pilot_id,w.epoch,w.local_id,w.actor_index,w.cid,w.generation,w.identity_rev,w.assignment_id,
  w.assignment_rev,w.employer_id,w.contract_rev,w.role_key,w.shift_id,w.shift_start,w.shift_end,
  OLD.world_ms,min(w.shift_end,NEW.world_ms),NEW.world_version,NEW.scene_rev,
  'station:'||w.actor_index||':'||NEW.world_version
 FROM pop_pilot_academic_station w WHERE w.epoch=NEW.epoch_id AND w.expected_world<=OLD.world_version
  AND w.shift_start<=OLD.world_ms AND w.shift_end>OLD.world_ms AND (
   EXISTS(SELECT 1 FROM pop_pilot_academic_post p WHERE p.expected_world=OLD.world_version AND p.expected_scene=OLD.scene_rev
    AND p.expected_ms=OLD.world_ms AND NEW.world_ms=OLD.world_ms+p.ticks*8000 AND NEW.motion_ms=OLD.motion_ms+p.ticks*8000)
   OR EXISTS(SELECT 1 FROM pop_pilot_scene_receipts r WHERE r.expected_world=OLD.world_version AND r.expected_scene=OLD.scene_rev
    AND r.op IN('advance-commute','wait-for-shift') AND r.expected_ms=OLD.world_ms AND r.next_ms=NEW.world_ms
    AND r.expected_motion=OLD.motion_ms AND r.next_motion=NEW.motion_ms)
   OR EXISTS(SELECT 1 FROM pop_pilot_academic_actions a WHERE a.expected_world=OLD.world_version AND a.expected_scene=OLD.scene_rev
    AND a.op IN('teacher-step','student-step') AND a.expected_ms=OLD.world_ms AND a.next_ms=NEW.world_ms
    AND a.expected_motion=OLD.motion_ms AND a.next_motion=NEW.motion_ms)
   OR EXISTS(SELECT 1 FROM pop_pilot_work_interval i WHERE i.expected_world=OLD.world_version AND i.expected_scene=OLD.scene_rev
    AND i.start_ms=OLD.world_ms AND i.end_ms=NEW.world_ms AND i.expected_motion=OLD.motion_ms AND NEW.motion_ms=OLD.motion_ms)
   OR EXISTS(SELECT 1 FROM pop_pilot_academic_log e WHERE e.expected_world=OLD.world_version AND e.expected_scene=OLD.scene_rev
    AND e.expected_ms=OLD.world_ms AND NEW.world_ms=OLD.world_ms+e.ticks*8000 AND NEW.motion_ms=OLD.motion_ms+e.ticks*8000)
  );
 -- The original active lesson ends before the student can leave. Only
 -- receipts for the subsequent campus walk can fill post-class review time.
 INSERT INTO pop_pilot_academic_frame
 SELECT w.pilot_id,w.epoch,w.local_id,w.actor_index,w.cid,w.generation,w.identity_rev,w.assignment_id,
  w.assignment_rev,w.employer_id,w.contract_rev,w.role_key,w.shift_id,w.shift_start,w.shift_end,
  OLD.world_ms,NEW.world_ms,NEW.world_version,NEW.scene_rev,'post-class:'||e.request_id
 FROM pop_pilot_academic_review w JOIN pop_pilot_academic_log e ON e.epoch=w.epoch
  AND e.expected_world=OLD.world_version AND e.expected_scene=OLD.scene_rev AND e.economy_rev=w.economy_rev
  AND e.expected_ms=OLD.world_ms AND NEW.world_ms=OLD.world_ms+e.ticks*8000 AND NEW.motion_ms=OLD.motion_ms+e.ticks*8000
  AND e.op IN ('walk-campus','walk-workshop')
 JOIN pop_pilot_academic_student s ON s.cid=e.student_cid AND s.state=e.student_motion AND s.seq=e.student_seq+e.ticks
 WHERE w.epoch=NEW.epoch_id AND w.shift_end>=NEW.world_ms;
END;
CREATE TRIGGER pop_pilot_academic_frame_immutable BEFORE UPDATE ON pop_pilot_academic_frame BEGIN SELECT RAISE(ABORT,'work frame immutable'); END;
CREATE TRIGGER pop_pilot_academic_frame_retain BEFORE DELETE ON pop_pilot_academic_frame BEGIN SELECT RAISE(ABORT,'work frame immutable'); END;
DROP VIEW pop_pilot_work_span;
CREATE VIEW pop_pilot_work_span AS
 SELECT pilot_id,epoch,local_id,actor_index,cid,generation,identity_rev,assignment_id,assignment_rev,
  employer_id,contract_rev,role_key,shift_id,shift_start,shift_end,start_ms,end_ms,expected_world+1 AS world_version,
  expected_scene+1 AS clock_revision,request_id AS receipt_id FROM pop_pilot_work_interval
 UNION ALL SELECT * FROM pop_pilot_work_external_span
 UNION ALL SELECT * FROM pop_pilot_academic_frame;
