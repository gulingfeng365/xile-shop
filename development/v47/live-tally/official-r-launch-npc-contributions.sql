-- Private add-only station contribution cache. No voter IDs, ballot choices,
-- tally results, keys, or seeds are embedded in this migration.
CREATE TABLE IF NOT EXISTS xile_ref_npc_station_proof (
 election_id TEXT NOT NULL,
 source TEXT NOT NULL CHECK(source='political-npc'),
 part INTEGER NOT NULL CHECK(part BETWEEN 0 AND 1999),
 plan_root TEXT NOT NULL CHECK(length(plan_root)=64),
 progress_digest TEXT NOT NULL CHECK(length(progress_digest)=64),
 payload TEXT NOT NULL CHECK(length(payload)<=32768 AND json_valid(payload)),
 mac TEXT NOT NULL CHECK(length(mac)=64 AND mac NOT GLOB '*[^0-9a-f]*'),
 PRIMARY KEY(election_id,source,part),
 FOREIGN KEY(election_id,source,part) REFERENCES xile_ref_npc_private_ballots(election_id,source,part),
 FOREIGN KEY(election_id,plan_root) REFERENCES xile_ref_station_plan(election_id,plan_root)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_npc_station_proof_guard BEFORE INSERT ON xile_ref_npc_station_proof BEGIN
 SELECT CASE WHEN NOT EXISTS (
  SELECT 1 FROM xile_ref_npc_private_ballots a JOIN xile_new_referendum e ON e.id=a.election_id
  JOIN xile_ref_station_plan s ON s.election_id=e.id AND s.plan_root=NEW.plan_root
  WHERE a.election_id=NEW.election_id AND a.part=NEW.part AND a.source=NEW.source
    AND a.progress_digest=NEW.progress_digest AND e.closed_by_ms>=e.end_ms
    AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=e.id)
    AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=e.id)
 ) THEN RAISE(ABORT,'missing active station and ballot authority') END;
 SELECT CASE WHEN EXISTS (SELECT 1 FROM xile_ref_npc_station_proof x WHERE x.election_id=NEW.election_id AND x.part=NEW.part
    AND x.payload=NEW.payload AND x.mac=NEW.mac AND x.progress_digest=NEW.progress_digest AND x.plan_root=NEW.plan_root) THEN RAISE(IGNORE) END;
 SELECT CASE WHEN EXISTS (SELECT 1 FROM xile_ref_npc_station_proof x WHERE x.election_id=NEW.election_id AND x.part=NEW.part)
    THEN RAISE(ABORT,'conflicting NPC station proof') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_npc_station_proof_no_update BEFORE UPDATE ON xile_ref_npc_station_proof
 BEGIN SELECT RAISE(ABORT,'retained NPC station proof'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_npc_station_proof_no_delete BEFORE DELETE ON xile_ref_npc_station_proof
 BEGIN SELECT RAISE(ABORT,'retained NPC station proof'); END;

