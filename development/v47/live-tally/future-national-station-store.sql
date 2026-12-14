-- Candidate migration. Do NOT apply without deploying the separate private
-- v2 control/verification bindings. No record, seed, old roll or contest is changed.
CREATE TABLE IF NOT EXISTS xile_ref_station_v2_projection(
 election_id TEXT NOT NULL REFERENCES xile_ref_national_packages(election_id),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 crosswalk_root TEXT NOT NULL CHECK(length(crosswalk_root)=64 AND crosswalk_root NOT GLOB '*[^a-f0-9]*'),
 part INTEGER NOT NULL CHECK(part>=0 AND part<=1999),
 digest TEXT NOT NULL CHECK(length(digest)=64 AND digest NOT GLOB '*[^a-f0-9]*'),
 body TEXT NOT NULL CHECK(length(CAST(body AS BLOB))<=131072 AND json_valid(body)
  AND json_type(body)='object' AND json_extract(body,'$.part')=part AND json_extract(body,'$.crosswalkRoot')=crosswalk_root),
 PRIMARY KEY(election_id,plan_digest,crosswalk_root,part)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v2_projection_open_guard BEFORE INSERT ON xile_ref_station_v2_projection
WHEN NOT EXISTS (
 SELECT 1 FROM xile_ref_crosswalk_v2_journal j JOIN civic_elections e ON e.id=j.election_id
 WHERE j.election_id=NEW.election_id AND j.kind='crosswalk' AND j.plan_digest=NEW.plan_digest AND e.kind='referendum'
 AND json_extract(j.approval_json,'$.crosswalkRoot')=NEW.crosswalk_root
 AND json_extract(j.approval_json,'$.mappingVersion')='xile-national-station-policy-v2'
 AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=e.id)
)
BEGIN SELECT RAISE(ABORT,'new signed crosswalk before ballot opening required'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v2_projection_immutable_insert BEFORE INSERT ON xile_ref_station_v2_projection
WHEN EXISTS (SELECT 1 FROM xile_ref_station_v2_projection x WHERE x.election_id=NEW.election_id AND x.plan_digest=NEW.plan_digest
 AND x.crosswalk_root=NEW.crosswalk_root AND x.part=NEW.part AND (x.digest<>NEW.digest OR x.body<>NEW.body))
BEGIN SELECT RAISE(ABORT,'station projection immutable collision'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v2_projection_immutable_update BEFORE UPDATE ON xile_ref_station_v2_projection
BEGIN SELECT RAISE(ABORT,'station projection checkpoint immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v2_projection_immutable_delete BEFORE DELETE ON xile_ref_station_v2_projection
BEGIN SELECT RAISE(ABORT,'station projection checkpoint immutable'); END;
CREATE TABLE IF NOT EXISTS xile_ref_station_v2_artifact(
 digest TEXT PRIMARY KEY NOT NULL CHECK(length(digest)=64 AND digest NOT GLOB '*[^a-f0-9]*'),
 body TEXT NOT NULL CHECK(length(CAST(body AS BLOB))<=2000000 AND json_valid(body))
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v2_artifact_immutable_insert BEFORE INSERT ON xile_ref_station_v2_artifact
WHEN EXISTS (SELECT 1 FROM xile_ref_station_v2_artifact x WHERE x.digest=NEW.digest AND x.body<>NEW.body)
BEGIN SELECT RAISE(ABORT,'station artifact immutable collision'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v2_artifact_immutable_update BEFORE UPDATE ON xile_ref_station_v2_artifact
BEGIN SELECT RAISE(ABORT,'station projection artifact immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v2_artifact_immutable_delete BEFORE DELETE ON xile_ref_station_v2_artifact
BEGIN SELECT RAISE(ABORT,'station projection artifact immutable'); END;
