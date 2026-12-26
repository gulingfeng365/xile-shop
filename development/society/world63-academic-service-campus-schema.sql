-- Optional new, private campus fixtures only. Never apply this to the
-- existing teacher, student, academy or production databases. No operator
-- action here can create identities, money, duty or a formal position.
CREATE TABLE pop_pilot_campus_slot(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,slot_id TEXT NOT NULL,revision INTEGER NOT NULL CHECK(revision>=0),
 student_cid TEXT NOT NULL,teacher_cid TEXT NOT NULL,slot TEXT NOT NULL CHECK(json_valid(slot) AND length(slot)<48000),
 person TEXT NOT NULL CHECK(json_valid(person) AND length(person)<48000),last_request TEXT,
 PRIMARY KEY(pilot_id,epoch,slot_id),FOREIGN KEY(pilot_id,epoch,student_cid)
 REFERENCES pop_pilot_academic_student(pilot_id,epoch,cid),
 CHECK(teacher_cid!=student_cid AND revision=json_extract(slot,'$.revision') AND slot_id=json_extract(slot,'$.id')),
 CHECK(epoch='synthetic.'||pilot_id||'.v1' AND pilot_id LIKE 'trial-campus-%')
) STRICT;
CREATE TABLE pop_pilot_campus_receipt(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,request_id TEXT NOT NULL,slot_id TEXT NOT NULL,
 expected_world INTEGER NOT NULL,expected_scene INTEGER NOT NULL,expected_ms INTEGER NOT NULL,
 expected_motion INTEGER NOT NULL,economy_rev INTEGER NOT NULL,expected_revision INTEGER NOT NULL,
 student_cid TEXT NOT NULL,teacher_cid TEXT NOT NULL,
 intent TEXT NOT NULL CHECK(json_valid(intent) AND length(intent)<2000),
 lesson TEXT CHECK(lesson IS NULL OR (json_valid(lesson) AND length(lesson)<8000)),
 after_slot TEXT NOT NULL CHECK(json_valid(after_slot)),after_person TEXT NOT NULL CHECK(json_valid(after_person)),
 PRIMARY KEY(pilot_id,epoch,request_id),UNIQUE(pilot_id,epoch,slot_id,expected_revision),
 FOREIGN KEY(pilot_id,epoch,slot_id) REFERENCES pop_pilot_campus_slot(pilot_id,epoch,slot_id)
) STRICT;
-- Preserve the same physical reservation across new requests and page
-- reloads. Distinct timetables cannot overlap for the same staff member,
-- learner or either occupied station. The intervals are half-open.
CREATE TABLE pop_pilot_campus_seat(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,slot_id TEXT NOT NULL,student_cid TEXT NOT NULL,teacher_cid TEXT NOT NULL,
 seat TEXT NOT NULL,staff TEXT NOT NULL,start_ms INTEGER NOT NULL,close_ms INTEGER NOT NULL,request_id TEXT NOT NULL,
 PRIMARY KEY(pilot_id,epoch,slot_id),
 FOREIGN KEY(pilot_id,epoch,request_id) REFERENCES pop_pilot_campus_receipt(pilot_id,epoch,request_id),
 CHECK(seat!=staff AND start_ms<close_ms AND close_ms-start_ms<=14400000)
) STRICT;
CREATE TRIGGER pop_pilot_campus_seat_lock BEFORE INSERT ON pop_pilot_campus_seat WHEN EXISTS(
 SELECT 1 FROM pop_pilot_campus_seat b WHERE b.epoch=NEW.epoch AND b.start_ms<NEW.close_ms AND b.close_ms>NEW.start_ms
  AND (b.student_cid IN(NEW.student_cid,NEW.teacher_cid) OR b.teacher_cid IN(NEW.student_cid,NEW.teacher_cid)
    OR b.seat IN(NEW.seat,NEW.staff) OR b.staff IN(NEW.seat,NEW.staff))
) BEGIN SELECT RAISE(ABORT,'campus scheduling conflict'); END;

CREATE VIEW pop_pilot_campus_active AS
 SELECT c.*,h.world_version,h.scene_rev,h.world_ms,h.motion_ms,e.revision economy_rev,
  s.local_id student_id,s.generation student_generation,s.proof_id enrollment_proof,s.proof_revision student_revision,
  i.local_id teacher_id,i.generation teacher_generation,i.revision identity_rev,
  json_extract(a.value,'$.revision') assignment_rev,json_extract(m.value,'$.contractRevision') employer_rev,
  json_extract(a.value,'$.roleKey') role_key
 FROM pop_pilot_campus_slot c
 JOIN pop_pilot_meta t ON t.pilot_id=c.pilot_id AND t.epoch=c.epoch AND t.mode='isolated-nonplayer-v1'
 JOIN pop_pilot_duty_head h ON h.epoch_id=c.epoch AND h.scope='private-pop-duty-d1-v1'
 JOIN pop_pilot_academic_student s ON s.pilot_id=c.pilot_id AND s.epoch=c.epoch AND s.cid=c.student_cid
 JOIN pop_pilot_economy_head e ON e.pilot_id=c.pilot_id AND e.epoch=c.epoch
 JOIN json_each(e.body,'$.assignments') a ON json_extract(a.value,'$.cid')=c.teacher_cid AND json_extract(a.value,'$.active')=1
  AND json_extract(a.value,'$.employerId')=json_extract(c.slot,'$.employerId')
  AND json_extract(a.value,'$.roleKey')=json_extract(c.slot,'$.authorizedRole')
 JOIN json_each(e.body,'$.employers') m ON json_extract(m.value,'$.id')=json_extract(a.value,'$.employerId')
  AND json_extract(m.value,'$.open')=1 AND json_extract(m.value,'$.sector')=5
  AND json_extract(m.value,'$.city')=s.city AND s.city=json_extract(c.slot,'$.course.city')
  AND json_extract(m.value,'$.worksite.plotId')=json_extract(c.slot,'$.course.plotId')
  AND json_extract(m.value,'$.worksite.plotId')||':'||json_extract(m.value,'$.worksite.floor')=json_extract(c.slot,'$.room')
 JOIN pop_pilot_identity_employable i ON i.pilot_id=c.pilot_id AND i.epoch=c.epoch AND i.cid=c.teacher_cid
  AND i.local_id=json_extract(a.value,'$.localId') AND i.generation=json_extract(a.value,'$.generation')
  AND i.revision=json_extract(a.value,'$.identityRevision') AND i.active=1 AND i.formal=0 AND i.city=s.city
 WHERE (c.revision=0 AND c.last_request IS NULL AND json_extract(c.slot,'$.book.phase')='open'
  OR EXISTS(SELECT 1 FROM pop_pilot_campus_receipt old WHERE old.pilot_id=c.pilot_id AND old.epoch=c.epoch
   AND old.slot_id=c.slot_id AND old.request_id=c.last_request AND old.expected_revision=c.revision-1
   AND old.after_slot=c.slot AND old.after_person=c.person AND old.student_cid=c.student_cid AND old.teacher_cid=c.teacher_cid))
 AND (c.revision=0 OR EXISTS(SELECT 1 FROM pop_pilot_campus_seat b WHERE b.pilot_id=c.pilot_id AND b.epoch=c.epoch
   AND b.slot_id=c.slot_id AND b.request_id=json_extract(c.slot,'$.book.openingId') AND b.student_cid=c.student_cid
   AND b.teacher_cid=c.teacher_cid AND b.start_ms=json_extract(c.slot,'$.startMs') AND b.close_ms=json_extract(c.slot,'$.closeMs')))
 AND (SELECT count(*) FROM pop_pilot_meta)=1;

CREATE TRIGGER pop_pilot_campus_validate BEFORE INSERT ON pop_pilot_campus_receipt BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_campus_active c WHERE c.pilot_id=NEW.pilot_id AND c.epoch=NEW.epoch AND c.slot_id=NEW.slot_id
   AND c.revision=NEW.expected_revision AND c.world_version=NEW.expected_world AND c.scene_rev=NEW.expected_scene
   AND c.world_ms=NEW.expected_ms AND c.motion_ms=NEW.expected_motion AND c.economy_rev=NEW.economy_rev
   AND c.student_cid=NEW.student_cid AND c.teacher_cid=NEW.teacher_cid AND c.world_ms>=json_extract(c.slot,'$.startMs')
   AND c.world_ms<json_extract(c.slot,'$.closeMs') AND json_extract(NEW.intent,'$.epochId')=c.epoch
   AND json_extract(NEW.intent,'$.slot')=c.slot_id AND json_extract(NEW.intent,'$.requestId')=NEW.request_id
   AND json_extract(NEW.intent,'$.revision')=c.revision AND json_extract(NEW.intent,'$.learner')=c.student_cid
   AND json_extract(NEW.intent,'$.generation')=c.student_generation
   AND json_remove(NEW.after_slot,'$.book','$.revision','$.nextPaper')=json_remove(c.slot,'$.book','$.revision','$.nextPaper')
   AND json_extract(NEW.after_slot,'$.revision')=c.revision+1 AND json_extract(NEW.after_slot,'$.book.learner.cid')=c.student_cid
   AND json_extract(NEW.after_slot,'$.book.instructor.cid')=c.teacher_cid
   AND json_extract(NEW.after_slot,'$.book.enrollmentProof')=c.enrollment_proof
   AND json_extract(NEW.after_slot,'$.book.assignmentRevision')=c.assignment_rev
   AND json_extract(NEW.after_slot,'$.book.employerRevision')=c.employer_rev
   AND json_extract(NEW.after_slot,'$.book.roleKey')=c.role_key
   AND (c.revision=0 AND json_extract(NEW.intent,'$.action')='begin'
    AND json_extract(NEW.lesson,'$.verified.ok')=1 AND json_extract(NEW.lesson,'$.performer.cid')=c.teacher_cid
    AND json_extract(NEW.lesson,'$.event.room')=json_extract(c.slot,'$.room')
    AND json_extract(NEW.after_slot,'$.book.openingId')=NEW.request_id AND c.world_ms=json_extract(c.slot,'$.startMs')
    OR c.revision>0 AND NEW.lesson IS NULL AND json_extract(NEW.intent,'$.action')!='begin'
     AND json_extract(NEW.after_slot,'$.book.openingId')=json_extract(c.slot,'$.book.openingId'))
 ) THEN RAISE(ABORT,'invalid campus version or proof') END;
END;
CREATE TRIGGER pop_pilot_campus_save AFTER INSERT ON pop_pilot_campus_receipt BEGIN
 INSERT INTO pop_pilot_campus_seat SELECT NEW.pilot_id,NEW.epoch,NEW.slot_id,NEW.student_cid,NEW.teacher_cid,
  json_extract(NEW.after_slot,'$.seat'),json_extract(NEW.after_slot,'$.staff'),json_extract(NEW.after_slot,'$.startMs'),
  json_extract(NEW.after_slot,'$.closeMs'),NEW.request_id WHERE NEW.expected_revision=0;
 UPDATE pop_pilot_campus_slot SET revision=revision+1,slot=NEW.after_slot,person=NEW.after_person,last_request=NEW.request_id
  WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND slot_id=NEW.slot_id AND revision=NEW.expected_revision;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'campus version lost') END;
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1
  WHERE epoch_id=NEW.epoch AND world_version=NEW.expected_world AND scene_rev=NEW.expected_scene;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'campus snapshot lost') END;
END;
CREATE TRIGGER pop_pilot_campus_receipt_retain BEFORE DELETE ON pop_pilot_campus_receipt BEGIN SELECT RAISE(ABORT,'campus receipt immutable'); END;
CREATE TRIGGER pop_pilot_campus_receipt_immutable BEFORE UPDATE ON pop_pilot_campus_receipt BEGIN SELECT RAISE(ABORT,'campus receipt immutable'); END;
CREATE TRIGGER pop_pilot_campus_booking_retain BEFORE DELETE ON pop_pilot_campus_seat BEGIN SELECT RAISE(ABORT,'campus seat immutable'); END;
CREATE TRIGGER pop_pilot_campus_booking_immutable BEFORE UPDATE ON pop_pilot_campus_seat BEGIN SELECT RAISE(ABORT,'campus seat immutable'); END;
