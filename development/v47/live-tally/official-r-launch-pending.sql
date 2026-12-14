-- XILE_ELECTION_DB only. Install after official-r-launch-authoring.sql,
-- npc-v2-snapshot-authority.sql and referendum-publication-persistence.sql.
-- A frozen selection fence and a private signed digest package per draft.
-- No ballots, keys, raw UIDs, CIDs or population-sized records.
CREATE TABLE IF NOT EXISTS xile_ref_national_fences (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_national_drafts(election_id),
 basis_digest TEXT NOT NULL CHECK(length(basis_digest)=64 AND basis_digest NOT GLOB '*[^a-f0-9]*'),
 fence_json TEXT NOT NULL CHECK(length(fence_json)<=4096 AND json_valid(fence_json) AND json_type(fence_json)='object')
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_national_fence_once BEFORE INSERT ON xile_ref_national_fences
BEGIN
 SELECT RAISE(ABORT,'stale or conflicting C38 freeze') WHERE
 EXISTS(SELECT 1 FROM xile_ref_national_fences WHERE election_id=NEW.election_id)
 OR EXISTS(SELECT 1 FROM xile_ref_publication_approval WHERE election_id=NEW.election_id)
 OR NOT EXISTS(
   SELECT 1 FROM xile_ref_national_drafts d JOIN civic_elections e ON e.id=d.election_id
   WHERE e.id=NEW.election_id AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
     AND json_extract(NEW.fence_json,'$.contestId')=e.id
     AND json_extract(NEW.fence_json,'$.clockRevision')=d.clock_revision
     AND json_extract(NEW.fence_json,'$.basisDigest')=NEW.basis_digest
     AND json_extract(NEW.fence_json,'$.cutoffWorldMs')>=d.world_at_anchor
     AND json_extract(NEW.fence_json,'$.cutoffWorldMs')<d.opens_at_game_ms);
END;
CREATE TRIGGER IF NOT EXISTS xile_national_fence_no_update BEFORE UPDATE ON xile_ref_national_fences
BEGIN SELECT RAISE(ABORT,'frozen eligibility'); END;
CREATE TRIGGER IF NOT EXISTS xile_national_fence_no_delete BEFORE DELETE ON xile_ref_national_fences
BEGIN SELECT RAISE(ABORT,'frozen eligibility'); END;

CREATE TABLE IF NOT EXISTS xile_ref_national_packages (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_national_fences(election_id),
 manifest TEXT NOT NULL UNIQUE CHECK(length(manifest)=64 AND manifest NOT GLOB '*[^a-f0-9]*'),
 package_json TEXT NOT NULL CHECK(length(package_json)<=524288 AND json_valid(package_json) AND json_type(package_json)='object'),
 audit_signature TEXT NOT NULL CHECK(length(audit_signature)=128 AND audit_signature NOT GLOB '*[^a-f0-9]*'),
 vault_ref TEXT NOT NULL CHECK(length(vault_ref) BETWEEN 6 AND 120 AND vault_ref NOT GLOB '*[^A-Za-z0-9._:-]*'),
 expires_utc_ms INTEGER NOT NULL CHECK(expires_utc_ms BETWEEN 1 AND 253402271999999)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_national_package_once BEFORE INSERT ON xile_ref_national_packages
BEGIN
 SELECT RAISE(ABORT,'stale or conflicting C38 package') WHERE
 EXISTS(SELECT 1 FROM xile_ref_national_packages WHERE election_id=NEW.election_id OR manifest=NEW.manifest)
 OR EXISTS(SELECT 1 FROM xile_ref_publication_approval WHERE election_id=NEW.election_id)
 OR EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=NEW.election_id)
 OR NOT EXISTS(
  SELECT 1 FROM xile_ref_national_fences f JOIN civic_elections e ON e.id=f.election_id
  JOIN xile_ref_npc_v2_authority a ON a.contest_id=e.id
  WHERE e.id=NEW.election_id AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
   AND json_extract(NEW.package_json,'$.id')=e.id
   AND json_extract(NEW.package_json,'$.authorityPin')=a.manifest_digest
   AND json_extract(NEW.package_json,'$.fence.basisDigest')=f.basis_digest
   AND NEW.expires_utc_ms<=json_extract(a.manifest_json,'$.expiresAtUtcMs')
   AND NEW.expires_utc_ms>CAST(strftime('%s',e.closes_at) AS INTEGER)*1000+CAST(substr(e.closes_at,21,3) AS INTEGER));
END;
CREATE TRIGGER IF NOT EXISTS xile_national_package_no_update BEFORE UPDATE ON xile_ref_national_packages
BEGIN SELECT RAISE(ABORT,'frozen package'); END;
CREATE TRIGGER IF NOT EXISTS xile_national_package_no_delete BEFORE DELETE ON xile_ref_national_packages
BEGIN SELECT RAISE(ABORT,'frozen package'); END;
