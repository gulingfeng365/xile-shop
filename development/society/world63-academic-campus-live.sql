-- New independent school rehearsal only; immutable actual learner route receipt.
CREATE TABLE pop_pilot_campus_live_learner(
 pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,slot_id TEXT NOT NULL,request_id TEXT UNIQUE NOT NULL,
 student_cid TEXT NOT NULL,world_version INTEGER NOT NULL,scene_revision INTEGER NOT NULL,
 world_ms INTEGER NOT NULL,motion_ms INTEGER NOT NULL,
 route TEXT NOT NULL CHECK(json_valid(route) AND length(route)<160000),
 expected_person TEXT NOT NULL CHECK(json_valid(expected_person)),
 person TEXT NOT NULL CHECK(json_valid(person))
) STRICT;
CREATE TRIGGER pop_pilot_campus_live_verify BEFORE INSERT ON pop_pilot_campus_live_learner BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_campus_active c JOIN pop_pilot_meta m USING(pilot_id,epoch)
  WHERE c.pilot_id=NEW.pilot_id AND c.epoch=NEW.epoch AND c.slot_id=NEW.slot_id
  AND m.mode='isolated-nonplayer-v1' AND c.student_cid=NEW.student_cid AND c.revision=0
  AND c.world_version=NEW.world_version AND c.scene_rev=NEW.scene_revision AND c.world_ms=NEW.world_ms
  AND c.motion_ms=NEW.motion_ms AND c.person=NEW.expected_person
  AND NEW.world_ms<json_extract(c.slot,'$.startMs')
  AND json_extract(NEW.route,'$.arrivedAt')<=json_extract(c.slot,'$.startMs')
  AND json_extract(NEW.route,'$.v.phase')='arrived'
  AND json_extract(NEW.route,'$.v.room')=json_extract(c.slot,'$.room')
  AND json_array_length(NEW.route,'$.frames')>0
  AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('users','sessions','bank_accounts','society_entities','society_world'))
 ) THEN RAISE(ABORT,'invalid learner route') END;
END;
CREATE TRIGGER pop_pilot_campus_live_apply AFTER INSERT ON pop_pilot_campus_live_learner BEGIN
 UPDATE pop_pilot_campus_slot SET person=NEW.person WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND slot_id=NEW.slot_id AND revision=0;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'learner slot changed') END;
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1 WHERE epoch_id=NEW.epoch AND world_version=NEW.world_version AND scene_rev=NEW.scene_revision;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'learner clock changed') END;
END;
CREATE TRIGGER pop_pilot_campus_live_retain BEFORE DELETE ON pop_pilot_campus_live_learner BEGIN SELECT RAISE(ABORT,'learner route immutable'); END;
CREATE TRIGGER pop_pilot_campus_live_immutable BEFORE UPDATE ON pop_pilot_campus_live_learner BEGIN SELECT RAISE(ABORT,'learner route immutable'); END;
