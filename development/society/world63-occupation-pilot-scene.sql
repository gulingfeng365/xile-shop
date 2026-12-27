-- PRIVATE dedicated nonplayer pilot D1 only. Requires shared meta + identity,
-- economy and duty migrations first. All external-source mutations invalidate
-- duty_head in their own transaction; no separate read-then-write window.
CREATE TABLE pop_pilot_scene_state(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,local_id TEXT NOT NULL,
 actor_index INTEGER NOT NULL CHECK(actor_index>=3780),cid TEXT NOT NULL,
 generation INTEGER NOT NULL CHECK(generation>0),seq INTEGER NOT NULL CHECK(seq>=0),
 body TEXT NOT NULL CHECK(json_valid(body) AND length(body)<160000),
 PRIMARY KEY(pilot_id,epoch,local_id),UNIQUE(pilot_id,epoch,actor_index),UNIQUE(pilot_id,epoch,cid)
);
CREATE TABLE pop_pilot_scene_receipts(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,request_id TEXT NOT NULL,
 local_id TEXT NOT NULL,actor_index INTEGER NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,
 identity_rev INTEGER NOT NULL,economy_rev INTEGER NOT NULL,
 expected_seq INTEGER NOT NULL,expected_world INTEGER NOT NULL,expected_scene INTEGER NOT NULL,
 expected_ms INTEGER NOT NULL,expected_motion INTEGER NOT NULL,
 next_ms INTEGER NOT NULL,next_motion INTEGER NOT NULL,
 op TEXT NOT NULL CHECK(op IN ('start-commute','advance-commute','wait-for-shift')),
 body TEXT NOT NULL CHECK(json_valid(body) AND length(body)<160000),
 PRIMARY KEY(pilot_id,epoch,request_id)
);
CREATE TRIGGER pop_pilot_scene_check BEFORE INSERT ON pop_pilot_scene_receipts BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM pop_pilot_meta)!=1 OR NOT EXISTS(
 SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1') OR EXISTS(
 SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 THEN RAISE(ABORT,'scene pilot marker') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1'
 AND world_version=NEW.expected_world AND scene_rev=NEW.expected_scene AND world_ms=NEW.expected_ms AND motion_ms=NEW.expected_motion)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_economy_head WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND revision=NEW.economy_rev)
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_identity_attested WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.local_id AND actor_index=NEW.actor_index
 AND cid=NEW.cid AND generation=NEW.generation AND revision=NEW.identity_rev)
 THEN RAISE(ABORT,'scene authority changed') END;
 SELECT CASE WHEN (NEW.op='start-commute' AND (NEW.expected_seq!=-1 OR EXISTS(
 SELECT 1 FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND local_id=NEW.local_id)
 OR (SELECT count(*) FROM pop_pilot_scene_state WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch)>=2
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
CREATE TRIGGER pop_pilot_scene_apply AFTER INSERT ON pop_pilot_scene_receipts BEGIN
 INSERT INTO pop_pilot_scene_state(pilot_id,epoch,local_id,actor_index,cid,generation,seq,body)
 VALUES(NEW.pilot_id,NEW.epoch,NEW.local_id,NEW.actor_index,NEW.cid,NEW.generation,NEW.expected_seq+1,NEW.body)
 ON CONFLICT(pilot_id,epoch,local_id) DO UPDATE SET seq=excluded.seq,body=excluded.body;
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1,world_ms=NEW.next_ms,motion_ms=NEW.next_motion
 WHERE epoch_id=NEW.epoch;
END;
CREATE TRIGGER pop_pilot_scene_proof_insert AFTER INSERT ON pop_pilot_identity_proofs
 BEGIN UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1
 WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1'; END;
CREATE TRIGGER pop_pilot_scene_proof_update AFTER UPDATE ON pop_pilot_identity_proofs
 BEGIN UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1
 WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1';
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1 WHERE epoch_id=OLD.epoch AND OLD.epoch!=NEW.epoch AND scope='private-pop-duty-d1-v1'; END;
CREATE TRIGGER pop_pilot_scene_proof_delete AFTER DELETE ON pop_pilot_identity_proofs
 BEGIN UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1
 WHERE epoch_id=OLD.epoch AND scope='private-pop-duty-d1-v1'; END;
CREATE TRIGGER pop_pilot_scene_identity_insert AFTER INSERT ON pop_pilot_identity_records
 BEGIN UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1
 WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1'; END;
CREATE TRIGGER pop_pilot_scene_identity_update AFTER UPDATE ON pop_pilot_identity_records
 BEGIN UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1
 WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1';
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1 WHERE epoch_id=OLD.epoch AND OLD.epoch!=NEW.epoch AND scope='private-pop-duty-d1-v1'; END;
CREATE TRIGGER pop_pilot_scene_identity_delete AFTER DELETE ON pop_pilot_identity_records
 BEGIN UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1
 WHERE epoch_id=OLD.epoch AND scope='private-pop-duty-d1-v1'; END;
CREATE TRIGGER pop_pilot_scene_economy_insert AFTER INSERT ON pop_pilot_economy_head
 BEGIN UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1
 WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1'; END;
CREATE TRIGGER pop_pilot_scene_economy_update AFTER UPDATE ON pop_pilot_economy_head
 BEGIN UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1
 WHERE epoch_id=NEW.epoch AND scope='private-pop-duty-d1-v1';
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1 WHERE epoch_id=OLD.epoch AND OLD.epoch!=NEW.epoch AND scope='private-pop-duty-d1-v1'; END;
CREATE TRIGGER pop_pilot_scene_economy_delete AFTER DELETE ON pop_pilot_economy_head
 BEGIN UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1
 WHERE epoch_id=OLD.epoch AND scope='private-pop-duty-d1-v1'; END;
