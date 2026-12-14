-- Additive election D1 only; no contests or signing keys are seeded.
CREATE TABLE IF NOT EXISTS xile_ref_station_plan (
 election_id TEXT PRIMARY KEY REFERENCES xile_new_referendum(id),
 plan_root TEXT NOT NULL CHECK(length(plan_root)=64),
 payload TEXT NOT NULL CHECK(length(payload)<=2097152 AND json_valid(payload)),
 directory_key TEXT NOT NULL,
 directory_signature TEXT NOT NULL CHECK(length(directory_signature)=128),
 witness_key TEXT NOT NULL,
 witness_signature TEXT NOT NULL CHECK(length(witness_signature)=128),
 UNIQUE(election_id,plan_root)
);
CREATE TRIGGER IF NOT EXISTS xile_ref_station_plan_no_reinsert BEFORE INSERT ON xile_ref_station_plan
 WHEN EXISTS(SELECT 1 FROM xile_ref_station_plan WHERE election_id=NEW.election_id)
 BEGIN SELECT RAISE(ABORT,'frozen station plan'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_plan_no_update BEFORE UPDATE ON xile_ref_station_plan
 BEGIN SELECT RAISE(ABORT,'frozen station plan'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_plan_no_delete BEFORE DELETE ON xile_ref_station_plan
 BEGIN SELECT RAISE(ABORT,'frozen station plan'); END;
CREATE TABLE IF NOT EXISTS xile_ref_station_publication (
 election_id TEXT PRIMARY KEY,
 plan_root TEXT NOT NULL,
 serial INTEGER NOT NULL CHECK(serial>0 AND serial<=1000000),
 payload TEXT NOT NULL CHECK(length(payload)<=4194304 AND json_valid(payload)),
 key_id TEXT NOT NULL,
 signature TEXT NOT NULL CHECK(length(signature)=128),
 FOREIGN KEY(election_id,plan_root) REFERENCES xile_ref_station_plan(election_id,plan_root)
);
CREATE TRIGGER IF NOT EXISTS xile_ref_station_publish_no_replace BEFORE INSERT ON xile_ref_station_publication
 WHEN NOT EXISTS(SELECT 1 FROM xile_new_referendum e WHERE e.id=NEW.election_id AND e.closed_by_ms IS NOT NULL)
 OR EXISTS(SELECT 1 FROM xile_ref_station_publication WHERE election_id=NEW.election_id)
 BEGIN SELECT RAISE(ABORT,'station publication requires a new closed contest'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_publish_forward BEFORE UPDATE ON xile_ref_station_publication
 WHEN OLD.election_id IS NOT NEW.election_id OR OLD.plan_root IS NOT NEW.plan_root
 OR NEW.serial<>OLD.serial+1
 BEGIN SELECT RAISE(ABORT,'station publication must advance one checkpoint'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_publish_no_delete BEFORE DELETE ON xile_ref_station_publication
 BEGIN SELECT RAISE(ABORT,'station publication is retained'); END;
