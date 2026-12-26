-- Additional host journal for a new, physically isolated community pilot only.
-- Patient route and waiting minutes use real server-owned map motion and
-- advance only the original private duty clock, never the formal clock.
CREATE TABLE pop_pilot_community_operator(
 pilot_id TEXT PRIMARY KEY CHECK(pilot_id='trial-community-city5'),
 epoch TEXT NOT NULL CHECK(epoch='synthetic.pop.community.city5.v2'),
 revision INTEGER NOT NULL CHECK(revision>=0),
 body TEXT NOT NULL CHECK(json_valid(body) AND length(body)<200000)
) STRICT;
CREATE TABLE pop_pilot_community_operator_receipt(
 request_id TEXT PRIMARY KEY,
 pilot_id TEXT NOT NULL REFERENCES pop_pilot_community_operator(pilot_id),
 epoch TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision>=0),
 action TEXT NOT NULL CHECK(action IN('patient-community-start','patient-community-step','community-wait')),
 world_version INTEGER NOT NULL,
 scene_rev INTEGER NOT NULL,
 world_ms INTEGER NOT NULL,
 motion_ms INTEGER NOT NULL,
 next_ms INTEGER NOT NULL,
 next_motion INTEGER NOT NULL,
 next_body TEXT NOT NULL CHECK(json_valid(next_body) AND length(next_body)<200000),
 UNIQUE(pilot_id,revision)
) STRICT;
CREATE TRIGGER pop_pilot_community_operator_verify BEFORE INSERT ON pop_pilot_community_operator_receipt BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_community_operator o JOIN pop_pilot_duty_head h ON h.epoch_id=o.epoch
  JOIN pop_pilot_meta m ON m.pilot_id=o.pilot_id AND m.epoch=o.epoch
  JOIN pop_pilot_community_slot s ON s.pilot_id=o.pilot_id AND s.epoch=o.epoch
  WHERE o.pilot_id=NEW.pilot_id AND o.epoch=NEW.epoch AND o.revision=NEW.revision
   AND m.mode='isolated-nonplayer-v1' AND (SELECT count(*) FROM pop_pilot_meta)=1
   AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
   AND h.scope='private-pop-duty-d1-v1' AND h.world_version=NEW.world_version AND h.scene_rev=NEW.scene_rev
   AND h.world_ms=NEW.world_ms AND h.motion_ms=NEW.motion_ms
   AND NEW.next_ms<=s.start_ms AND NEW.next_ms>=NEW.world_ms
   AND NEW.next_motion>=NEW.motion_ms
   AND EXISTS(SELECT 1 FROM pop_pilot_community_counter c WHERE c.pilot_id=o.pilot_id AND c.epoch=o.epoch)
   AND ((NEW.action='patient-community-start' AND NEW.next_ms=NEW.world_ms AND NEW.next_motion=NEW.motion_ms
    AND json_extract(o.body,'$.journey') IS NULL AND json_extract(NEW.next_body,'$.journey.seq')=0
    AND NOT EXISTS(SELECT 1 FROM pop_pilot_community_event))
   OR (NEW.action='patient-community-step' AND NEW.next_ms=NEW.world_ms+8000 AND NEW.next_motion=NEW.motion_ms+8000
    AND json_extract(o.body,'$.journey.phase')!='arrived'
    AND json_extract(NEW.next_body,'$.journey.seq')=json_extract(o.body,'$.journey.seq')+1
    AND NOT EXISTS(SELECT 1 FROM pop_pilot_community_event))
   OR (NEW.action='community-wait' AND NEW.next_ms=NEW.world_ms+60000 AND NEW.next_motion=NEW.motion_ms
    AND json_extract(o.body,'$.journey.phase')='arrived' AND NEW.next_body=o.body
    AND (SELECT count(*) FROM pop_pilot_community_event)=1))
 ) THEN RAISE(ABORT,'community operator snapshot changed') END;
END;
CREATE TRIGGER pop_pilot_community_operator_apply AFTER INSERT ON pop_pilot_community_operator_receipt BEGIN
 UPDATE pop_pilot_community_operator SET revision=revision+1,body=NEW.next_body WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND revision=NEW.revision;
 UPDATE pop_pilot_duty_head SET world_ms=NEW.next_ms,motion_ms=NEW.next_motion,world_version=world_version+1,scene_rev=scene_rev+1 WHERE epoch_id=NEW.epoch;
END;
CREATE TRIGGER pop_pilot_community_operator_immutable BEFORE UPDATE ON pop_pilot_community_operator_receipt BEGIN SELECT RAISE(ABORT,'immutable operator receipt'); END;
CREATE TRIGGER pop_pilot_community_operator_retain BEFORE DELETE ON pop_pilot_community_operator_receipt BEGIN SELECT RAISE(ABORT,'immutable operator receipt'); END;
