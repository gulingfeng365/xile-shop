-- Isolated additive schema. No seed, production wiring, or default territory.
CREATE TABLE IF NOT EXISTS xile_official_territory_version (
 revision TEXT PRIMARY KEY NOT NULL CHECK(length(revision) BETWEEN 1 AND 80),
 version_no INTEGER NOT NULL UNIQUE CHECK(typeof(version_no)='integer' AND version_no>=1),
 root TEXT NOT NULL UNIQUE CHECK(length(root)=64 AND root NOT GLOB '*[^a-f0-9]*'),
 manifest_json TEXT NOT NULL CHECK(length(CAST(manifest_json AS BLOB))<=1500000
  AND json_valid(manifest_json) AND json_type(manifest_json)='object')
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_official_territory_approval (
 revision TEXT NOT NULL REFERENCES xile_official_territory_version(revision),
 role TEXT NOT NULL CHECK(role IN ('territory-registrar','election-auditor')),
 key_id TEXT NOT NULL CHECK(length(key_id) BETWEEN 1 AND 80),
 signed_at_utc_ms INTEGER NOT NULL CHECK(typeof(signed_at_utc_ms)='integer' AND signed_at_utc_ms>=0),
 signature TEXT NOT NULL CHECK(length(signature)=128 AND signature NOT GLOB '*[^a-f0-9]*'),
 PRIMARY KEY(revision,role), UNIQUE(revision,key_id)
) WITHOUT ROWID;
-- Import permission is operator-owned. Rows alone confer no legal authority:
-- the read adapter verifies every pin and both exact Ed25519 signatures.
CREATE TRIGGER IF NOT EXISTS xile_territory_no_replace BEFORE INSERT ON xile_official_territory_version
WHEN EXISTS(SELECT 1 FROM xile_official_territory_version WHERE revision=NEW.revision OR version_no=NEW.version_no OR root=NEW.root)
BEGIN SELECT RAISE(ABORT,'territory version is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_territory_no_update BEFORE UPDATE ON xile_official_territory_version
BEGIN SELECT RAISE(ABORT,'territory version is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_territory_no_delete BEFORE DELETE ON xile_official_territory_version
BEGIN SELECT RAISE(ABORT,'territory version is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_territory_approval_no_replace BEFORE INSERT ON xile_official_territory_approval
WHEN EXISTS(SELECT 1 FROM xile_official_territory_approval WHERE revision=NEW.revision AND (role=NEW.role OR key_id=NEW.key_id))
BEGIN SELECT RAISE(ABORT,'territory approval is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_territory_approval_no_update BEFORE UPDATE ON xile_official_territory_approval
BEGIN SELECT RAISE(ABORT,'territory approval is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_territory_approval_no_delete BEFORE DELETE ON xile_official_territory_approval
BEGIN SELECT RAISE(ABORT,'territory approval is immutable'); END;
