-- Aggregate profile lineage only; no per-person page materialization, draft,
-- vote or key in this election D1 migration.
CREATE TABLE IF NOT EXISTS xile_c38_live_profile_manifest(
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_national_fences(election_id),
 basis_digest TEXT NOT NULL CHECK(length(basis_digest)=64 AND basis_digest NOT GLOB '*[^a-f0-9]*'),
 authority_pin TEXT NOT NULL CHECK(length(authority_pin)=64 AND authority_pin NOT GLOB '*[^a-f0-9]*'),
 snapshot_root TEXT NOT NULL UNIQUE CHECK(length(snapshot_root)=64 AND snapshot_root NOT GLOB '*[^a-f0-9]*'),
 identity_root TEXT NOT NULL CHECK(length(identity_root)=64 AND identity_root NOT GLOB '*[^a-f0-9]*'),
 world_ms INTEGER NOT NULL CHECK(world_ms BETWEEN 1767225600000 AND 253402271999999),
 population INTEGER NOT NULL CHECK(population BETWEEN 25000000 AND 100000000),
 manifest_json TEXT NOT NULL CHECK(length(manifest_json) BETWEEN 1 AND 262144 AND json_valid(manifest_json))
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_c38_live_profile_directory(
 election_id TEXT NOT NULL REFERENCES xile_c38_live_profile_manifest(election_id),
 part INTEGER NOT NULL CHECK(part BETWEEN 0 AND 1999),
 directory_digest TEXT NOT NULL CHECK(length(directory_digest)=64 AND directory_digest NOT GLOB '*[^a-f0-9]*'),
 directory_json TEXT NOT NULL CHECK(length(directory_json) BETWEEN 1 AND 16384 AND json_valid(directory_json)),
 PRIMARY KEY(election_id,part), UNIQUE(election_id,directory_digest)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_c38_live_manifest_insert BEFORE INSERT ON xile_c38_live_profile_manifest
 BEGIN
 SELECT RAISE(ABORT,'unapproved profile manifest') WHERE EXISTS(
 SELECT 1 FROM xile_c38_live_profile_manifest b WHERE b.election_id=NEW.election_id OR b.snapshot_root=NEW.snapshot_root)
 OR NOT EXISTS(
 SELECT 1 FROM xile_ref_national_fences f JOIN xile_ref_national_lifecycle l ON l.election_id=f.election_id AND l.basis_digest=f.basis_digest
 JOIN xile_ref_npc_v2_authority a ON a.contest_id=f.election_id
 WHERE f.election_id=NEW.election_id AND f.basis_digest=NEW.basis_digest AND a.manifest_digest=NEW.authority_pin
 AND json_extract(a.manifest_json,'$.snapshotRoot')=NEW.snapshot_root AND json_extract(a.manifest_json,'$.identityRoot')=NEW.identity_root
 AND json_extract(a.manifest_json,'$.worldMs')=NEW.world_ms AND json_extract(f.fence_json,'$.cutoffWorldMs')=NEW.world_ms
 AND json_extract(a.manifest_json,'$.population')=NEW.population
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=f.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=f.election_id)
 );
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_live_directory_insert BEFORE INSERT ON xile_c38_live_profile_directory
 BEGIN
 SELECT RAISE(ABORT,'unapproved profile directory') WHERE EXISTS(SELECT 1 FROM xile_c38_live_profile_directory d
 WHERE d.election_id=NEW.election_id AND (d.part=NEW.part OR d.directory_digest=NEW.directory_digest))
 OR NOT EXISTS(SELECT 1 FROM xile_c38_live_profile_manifest b WHERE b.election_id=NEW.election_id
 AND json_extract(b.manifest_json,'$.parts['||NEW.part||']')=NEW.directory_digest
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=b.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=b.election_id));
 END;
CREATE TRIGGER IF NOT EXISTS xile_c38_live_manifest_no_update BEFORE UPDATE ON xile_c38_live_profile_manifest
 BEGIN SELECT RAISE(ABORT,'immutable live profile manifest'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_live_manifest_no_delete BEFORE DELETE ON xile_c38_live_profile_manifest
 BEGIN SELECT RAISE(ABORT,'immutable live profile manifest'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_live_directory_no_update BEFORE UPDATE ON xile_c38_live_profile_directory
 BEGIN SELECT RAISE(ABORT,'immutable live profile directory'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_live_directory_no_delete BEFORE DELETE ON xile_c38_live_profile_directory
 BEGIN SELECT RAISE(ABORT,'immutable live profile directory'); END;
