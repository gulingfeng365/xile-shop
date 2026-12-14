CREATE TABLE IF NOT EXISTS xile_official_owner_territory_machine_key (
 key_id TEXT PRIMARY KEY NOT NULL,
 public_key TEXT NOT NULL UNIQUE CHECK(length(public_key)=64 AND public_key NOT GLOB '*[^a-f0-9]*'),
 public_fingerprint TEXT NOT NULL UNIQUE CHECK(length(public_fingerprint)=64 AND public_fingerprint NOT GLOB '*[^a-f0-9]*'),
 not_before_utc_ms INTEGER NOT NULL CHECK(not_before_utc_ms>0),
 not_after_utc_ms INTEGER NOT NULL CHECK(not_after_utc_ms>not_before_utc_ms),
 scope TEXT NOT NULL CHECK(scope='territory-only:v1')
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_owner_geo_key_no_replace BEFORE INSERT ON xile_official_owner_territory_machine_key
WHEN EXISTS(SELECT 1 FROM xile_official_owner_territory_machine_key WHERE key_id=NEW.key_id OR public_key=NEW.public_key OR public_fingerprint=NEW.public_fingerprint)
BEGIN SELECT RAISE(ABORT,'owner_geo_machine_key_exists'); END;
CREATE TRIGGER IF NOT EXISTS xile_owner_geo_key_no_update BEFORE UPDATE ON xile_official_owner_territory_machine_key
BEGIN SELECT RAISE(ABORT,'owner_geo_machine_key_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_owner_geo_key_no_delete BEFORE DELETE ON xile_official_owner_territory_machine_key
BEGIN SELECT RAISE(ABORT,'owner_geo_machine_key_immutable'); END;
CREATE VIEW IF NOT EXISTS xile_official_owner_territory_register AS SELECT
 NULL revision,NULL version_no,NULL root,NULL manifest_json,NULL owner_uid,NULL basis_digest,NULL review_revision,NULL reviewed_utc_ms,
 NULL key_id,NULL key_public,NULL key_fingerprint,NULL key_not_before_utc_ms,NULL key_not_after_utc_ms,NULL machine_signature WHERE 0;
CREATE TRIGGER IF NOT EXISTS xile_official_owner_territory_register
INSTEAD OF INSERT ON xile_official_owner_territory_register
BEGIN
 INSERT INTO xile_official_owner_territory_machine_key VALUES (NEW.key_id,NEW.key_public,NEW.key_fingerprint,NEW.key_not_before_utc_ms,NEW.key_not_after_utc_ms,'territory-only:v1');
 INSERT INTO xile_official_territory_version VALUES (NEW.revision,NEW.version_no,NEW.root,NEW.manifest_json);
 INSERT INTO xile_official_owner_territory_proof VALUES (NEW.revision,NEW.owner_uid,NEW.basis_digest,NEW.review_revision,NEW.reviewed_utc_ms,NEW.key_id,NEW.machine_signature);
END;
