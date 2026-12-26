-- NEW independent, verified-empty pilot DB only. Install AFTER V1 schema,
-- before approved seeding. Never apply to an existing pilot/formal binding.
-- Submit all statements as ONE atomic D1 batch. Refuse any preexisting
-- job/scene/duty state or formal table before changing the legacy trigger.
CREATE TABLE pop_pilot_scene_v2_install_guard (id INTEGER PRIMARY KEY CHECK(id=1),allowed INTEGER CHECK(allowed=1));
INSERT INTO pop_pilot_scene_v2_install_guard VALUES(1,CASE WHEN
 (SELECT count(*) FROM pop_pilot_meta)=1
 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE mode='isolated-nonplayer-v1' AND epoch LIKE 'synthetic.%')
 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 AND NOT EXISTS(SELECT 1 FROM pop_pilot_scene_state)
 AND NOT EXISTS(SELECT 1 FROM pop_pilot_scene_receipts)
 AND NOT EXISTS(SELECT 1 FROM pop_pilot_duty_binding)
 AND NOT EXISTS(SELECT 1 FROM pop_pilot_economy_head)
 THEN 1 ELSE 0 END);
CREATE TABLE pop_pilot_scene_v2_config (
 pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL UNIQUE CHECK(epoch LIKE 'synthetic.%'),
 version TEXT NOT NULL CHECK(version='private-pop-scene-multirole-v2'),
 employer_id TEXT NOT NULL CHECK(employer_id LIKE 'pilot:%'),capacity INTEGER NOT NULL CHECK(capacity BETWEEN 3 AND 5)
) WITHOUT ROWID;
CREATE TRIGGER pop_pilot_scene_v2_config_guard BEFORE INSERT ON pop_pilot_scene_v2_config BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM pop_pilot_meta)!=1
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 OR EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 OR EXISTS(SELECT 1 FROM pop_pilot_scene_state) OR EXISTS(SELECT 1 FROM pop_pilot_scene_receipts)
 THEN RAISE(ABORT,'v2 realm must be isolated and empty') END;
END;
CREATE TRIGGER pop_pilot_scene_v2_config_no_update BEFORE UPDATE ON pop_pilot_scene_v2_config BEGIN SELECT RAISE(ABORT,'immutable v2 config'); END;
CREATE TRIGGER pop_pilot_scene_v2_config_no_delete BEFORE DELETE ON pop_pilot_scene_v2_config BEGIN SELECT RAISE(ABORT,'immutable v2 config'); END;
DROP TRIGGER pop_pilot_scene_check;
CREATE TRIGGER pop_pilot_scene_check BEFORE INSERT ON pop_pilot_scene_receipts BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM pop_pilot_meta)!=1 OR NOT EXISTS(
 SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1') OR EXISTS(
 SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 THEN RAISE(ABORT,'scene pilot marker') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM pop_pilot_scene_v2_config WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch) AND
 (coalesce(json_extract(NEW.body,'$.sceneVersion'),'v1')<>'private-pop-scene-multirole-v2' OR NOT EXISTS(SELECT 1 FROM pop_pilot_scene_v2_config WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND employer_id=json_extract(NEW.body,'$.employerId'))) THEN RAISE(ABORT,'explicit v2 scene required') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1'
 AND world_version=NEW.expected_world AND scene_rev=NEW.expected_scene AND world_ms=NEW.expected_ms AND motion_ms=NEW.expected_motion)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_economy_head WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND revision=NEW.economy_rev)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_identity_attested WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.local_id AND actor_index=NEW.actor_index
 AND cid=NEW.cid AND generation=NEW.generation AND revision=NEW.identity_rev)
 THEN RAISE(ABORT,'scene authority changed') END;
 SELECT CASE WHEN (NEW.op='start-commute' AND (NEW.expected_seq!=-1 OR EXISTS(
 SELECT 1 FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.local_id)
 OR (SELECT count(*) FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch)>=COALESCE((SELECT capacity FROM pop_pilot_scene_v2_config WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND version='private-pop-scene-multirole-v2' AND employer_id=json_extract(NEW.body,'$.employerId')),2)
 OR (EXISTS(SELECT 1 FROM pop_pilot_scene_v2_config WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch) AND
    (NOT EXISTS(SELECT 1 FROM pop_pilot_scene_v2_config WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND employer_id=json_extract(NEW.body,'$.employerId')) OR
     EXISTS (SELECT 1 FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND json_extract(body,'$.roleKey')=json_extract(NEW.body,'$.roleKey'))))
 OR NEW.next_ms!=NEW.expected_ms OR NEW.next_motion!=NEW.expected_motion))
 OR (NEW.op='advance-commute' AND (NOT EXISTS(SELECT 1 FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.local_id
 AND actor_index=NEW.actor_index AND cid=NEW.cid AND generation=NEW.generation AND seq=NEW.expected_seq)
 OR NEW.next_ms-NEW.expected_ms!=8000 OR NEW.next_motion-NEW.expected_motion!=8000))
 OR (NEW.op='wait-for-shift' AND (NOT EXISTS(SELECT 1 FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.local_id AND actor_index=NEW.actor_index AND cid=NEW.cid AND generation=NEW.generation AND seq=NEW.expected_seq AND json_extract(body,'$.phase')='arrived')
 OR EXISTS(SELECT 1 FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id!=NEW.local_id AND json_extract(body,'$.phase')!='arrived')
 OR NEW.next_ms-NEW.expected_ms<=0 OR NEW.next_ms-NEW.expected_ms>600000 OR NEW.next_motion-NEW.expected_motion!=NEW.next_ms-NEW.expected_ms))
 OR coalesce(json_extract(NEW.body,'$.seq'),-9)!=NEW.expected_seq+1
 THEN RAISE(ABORT,'scene step conflict') END;
END;
