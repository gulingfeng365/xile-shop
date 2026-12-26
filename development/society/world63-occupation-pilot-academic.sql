-- Private one-teacher/one enrolled synthetic student only. Requires identity,
-- economy, duty and scene migrations. No formal pupil, wallet or NPC enrollment.
CREATE TABLE pop_pilot_academic_student(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,local_id TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,
 city INTEGER NOT NULL,home_plot TEXT NOT NULL,proof_id TEXT NOT NULL,proof_revision INTEGER NOT NULL,
 state TEXT CHECK(state IS NULL OR (json_valid(state) AND length(state)<160000)),seq INTEGER NOT NULL DEFAULT -1,
 PRIMARY KEY(pilot_id,epoch),UNIQUE(pilot_id,epoch,cid)
);
CREATE TABLE pop_pilot_academic_actions(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,request_id TEXT NOT NULL,teacher_id TEXT NOT NULL,
 op TEXT NOT NULL CHECK(op IN ('teacher-prepare','teacher-step','student-start','student-step','lesson-start')),
 expected_teacher_seq INTEGER NOT NULL,expected_student_seq INTEGER NOT NULL,
 expected_world INTEGER NOT NULL,expected_scene INTEGER NOT NULL,expected_ms INTEGER NOT NULL,expected_motion INTEGER NOT NULL,economy_rev INTEGER NOT NULL,
 teacher_cid TEXT NOT NULL,teacher_gen INTEGER NOT NULL,teacher_identity_rev INTEGER NOT NULL,student_proof_rev INTEGER NOT NULL,
 next_ms INTEGER NOT NULL,next_motion INTEGER NOT NULL,
 teacher_body TEXT NOT NULL CHECK(json_valid(teacher_body) AND length(teacher_body)<160000),
 student_body TEXT CHECK(student_body IS NULL OR (json_valid(student_body) AND length(student_body)<160000)),
 lesson TEXT CHECK(lesson IS NULL OR json_valid(lesson)),
 PRIMARY KEY(pilot_id,epoch,request_id)
);
CREATE TABLE pop_pilot_academic_lessons(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,request_id TEXT NOT NULL,
 teacher_id TEXT NOT NULL,student_id TEXT NOT NULL,teacher_cid TEXT NOT NULL,student_cid TEXT NOT NULL,
 city INTEGER NOT NULL,started_at INTEGER NOT NULL,course TEXT NOT NULL CHECK(json_valid(course)),
 PRIMARY KEY(pilot_id,epoch),UNIQUE(pilot_id,epoch,request_id)
);
CREATE TRIGGER pop_pilot_academic_student_check BEFORE INSERT ON pop_pilot_academic_student BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM pop_pilot_meta)!=1 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 OR EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1') OR NEW.seq!=-1 OR NEW.state IS NOT NULL
 THEN RAISE(ABORT,'academic student private bootstrap only') END;
END;
CREATE TRIGGER pop_pilot_academic_student_immutable BEFORE UPDATE OF pilot_id,epoch,local_id,cid,generation,city,home_plot,proof_id,proof_revision ON pop_pilot_academic_student BEGIN SELECT RAISE(ABORT,'approved enrollment immutable'); END;
CREATE TRIGGER pop_pilot_academic_student_delete BEFORE DELETE ON pop_pilot_academic_student BEGIN SELECT RAISE(ABORT,'approved enrollment immutable'); END;
CREATE TRIGGER pop_pilot_academic_student_head AFTER INSERT ON pop_pilot_academic_student BEGIN
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1 WHERE epoch_id=NEW.epoch;
END;
-- The one-teacher teaching trial cannot share the private physical scene with
-- a second worker commute. New starts require a distinct pilot/epoch.
CREATE TRIGGER pop_pilot_academic_no_concurrent_commute BEFORE INSERT ON pop_pilot_scene_receipts
 WHEN EXISTS(SELECT 1 FROM pop_pilot_academic_actions WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch) BEGIN SELECT RAISE(ABORT,'academic scene active'); END;
CREATE TRIGGER pop_pilot_academic_check BEFORE INSERT ON pop_pilot_academic_actions BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM pop_pilot_meta)!=1 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 OR EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 THEN RAISE(ABORT,'academic marker') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1' AND world_version=NEW.expected_world AND scene_rev=NEW.expected_scene AND world_ms=NEW.expected_ms AND motion_ms=NEW.expected_motion)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_economy_head WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND revision=NEW.economy_rev)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_identity_attested WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.teacher_id AND cid=NEW.teacher_cid AND generation=NEW.teacher_gen AND revision=NEW.teacher_identity_rev)
 OR (SELECT count(*) FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch)!=1
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.teacher_id AND cid=NEW.teacher_cid AND generation=NEW.teacher_gen AND seq=NEW.expected_teacher_seq)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_academic_student WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND proof_revision=NEW.student_proof_rev AND seq=NEW.expected_student_seq)
 THEN RAISE(ABORT,'academic authorities changed') END;
 SELECT CASE WHEN (NEW.op IN ('teacher-step','student-step') AND (NEW.next_ms-NEW.expected_ms!=8000 OR NEW.next_motion-NEW.expected_motion!=8000))
 OR (NEW.op NOT IN ('teacher-step','student-step') AND (NEW.next_ms!=NEW.expected_ms OR NEW.next_motion!=NEW.expected_motion))
 THEN RAISE(ABORT,'academic clock step') END;
 SELECT CASE WHEN NEW.op='lesson-start' AND (NEW.lesson IS NULL OR EXISTS(SELECT 1 FROM pop_pilot_academic_lessons WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.teacher_id AND json_extract(body,'$.phase')='classroom-ready' AND json_extract(body,'$.room')='district-'||json_extract(body,'$.city')||'-5:2' AND json_extract(body,'$.position[0]')=420 AND json_extract(body,'$.position[1]')=250)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_academic_student WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND json_extract(state,'$.phase')='arrived' AND json_extract(state,'$.room')='district-'||city||'-5:2' AND json_extract(state,'$.position[0]')=193 AND json_extract(state,'$.position[1]')=248 AND cid!=NEW.teacher_cid)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_duty_receipt WHERE epoch_id=NEW.epoch AND kind='checkin' AND actor_index=json_extract(NEW.teacher_body,'$.actorIndex')
 AND cid=NEW.teacher_cid AND generation=NEW.teacher_gen AND assignment_id=json_extract(NEW.teacher_body,'$.assignmentId') AND assignment_rev=json_extract(NEW.teacher_body,'$.assignmentRevision')
 AND employer_id=json_extract(NEW.teacher_body,'$.employerId') AND employer_rev=json_extract(NEW.teacher_body,'$.employerRevision')
 AND role_key=json_extract(NEW.teacher_body,'$.roleKey') AND shift_start=json_extract(NEW.lesson,'$.shiftStart') AND performed_at<=NEW.expected_ms)
 OR json_extract(NEW.lesson,'$.verified.ok') IS NOT 1 OR json_extract(NEW.lesson,'$.teacherRole') IS NOT 'instructor' OR json_extract(NEW.lesson,'$.studentRole') IS NOT 'attendee' OR json_extract(NEW.lesson,'$.course.start') IS NOT NEW.expected_ms OR json_extract(NEW.lesson,'$.course.end') IS NOT NEW.expected_ms+3600000)
 THEN RAISE(ABORT,'lesson prerequisites') END;
 SELECT CASE WHEN (NEW.op IN ('teacher-prepare','teacher-step','lesson-start') AND coalesce(json_extract(NEW.teacher_body,'$.seq'),-9)!=NEW.expected_teacher_seq+1)
 OR (NEW.op IN ('student-start','student-step') AND coalesce(json_extract(NEW.student_body,'$.seq'),-9)!=NEW.expected_student_seq+1)
 THEN RAISE(ABORT,'academic sequence') END;
 SELECT CASE WHEN NEW.op<>'lesson-start' AND NEW.lesson IS NOT NULL THEN RAISE(ABORT,'lesson mismatch') END;
END;
CREATE TRIGGER pop_pilot_academic_apply AFTER INSERT ON pop_pilot_academic_actions BEGIN
 UPDATE pop_pilot_scene_state SET seq=seq+1,body=NEW.teacher_body
 WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.teacher_id AND NEW.op IN ('teacher-prepare','teacher-step','lesson-start');
 UPDATE pop_pilot_academic_student SET seq=seq+1,state=NEW.student_body
 WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND NEW.op IN ('student-start','student-step');
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1,world_ms=NEW.next_ms,motion_ms=NEW.next_motion WHERE epoch_id=NEW.epoch;
 INSERT INTO pop_pilot_academic_lessons SELECT NEW.pilot_id,NEW.epoch,NEW.request_id,NEW.teacher_id,s.local_id,NEW.teacher_cid,s.cid,
 s.city,NEW.expected_ms,NEW.lesson FROM pop_pilot_academic_student s
 WHERE NEW.op='lesson-start' AND s.pilot_id=NEW.pilot_id AND s.epoch=NEW.epoch;
 INSERT INTO pop_pilot_duty_receipt SELECT NEW.epoch,'academic:'||NEW.request_id,json_extract(NEW.teacher_body,'$.actorIndex'),NEW.teacher_cid,NEW.teacher_gen,
 json_extract(NEW.teacher_body,'$.assignmentId'),json_extract(NEW.teacher_body,'$.assignmentRevision'),json_extract(NEW.teacher_body,'$.employerId'),
 json_extract(NEW.teacher_body,'$.employerRevision'),json_extract(NEW.teacher_body,'$.roleKey'),json_extract(NEW.lesson,'$.shiftStart'),'service',
 'lesson:'||json_extract(NEW.lesson,'$.reference'),'teacher:'||NEW.request_id,NEW.expected_ms WHERE NEW.op='lesson-start';
END;
