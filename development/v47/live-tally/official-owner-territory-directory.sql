-- Apply after chamber-directory.sql and xile_federal_owner_review_v1.
-- No synthetic registrar or auditor records; old verification remains intact.
CREATE TABLE IF NOT EXISTS xile_official_owner_territory_proof(
 revision TEXT PRIMARY KEY NOT NULL REFERENCES xile_official_territory_version(revision),
 owner_uid TEXT NOT NULL,
 basis_digest TEXT NOT NULL CHECK(length(basis_digest)=64 AND basis_digest NOT GLOB '*[^a-f0-9]*'),
 review_revision INTEGER NOT NULL CHECK(review_revision>0),
 reviewed_utc_ms INTEGER NOT NULL CHECK(reviewed_utc_ms>0),
 machine_key_id TEXT NOT NULL CHECK(length(machine_key_id)>0 AND length(machine_key_id)<=80),
 machine_signature TEXT NOT NULL CHECK(length(machine_signature)=128 AND machine_signature NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_owner_territory_proof_guard BEFORE INSERT ON xile_official_owner_territory_proof
BEGIN
 SELECT RAISE(ABORT,'owner_territory_proof_exists') WHERE EXISTS(SELECT 1 FROM xile_official_owner_territory_proof WHERE revision=NEW.revision);
 SELECT RAISE(ABORT,'owner_territory_approval_stale') WHERE NOT EXISTS(
 SELECT 1 FROM xile_federal_owner_review_v1 d JOIN xile_official_territory_version v ON v.revision=NEW.revision
  WHERE json_extract(v.manifest_json,'$.basisDigest')=NEW.basis_digest AND d.owner_uid=NEW.owner_uid
    AND d.subject='territory' AND d.subject_digest=NEW.basis_digest AND d.revision=NEW.review_revision
    AND d.decided_utc_ms=NEW.reviewed_utc_ms AND d.decision='approve'
    AND d.revision=(SELECT max(a.revision) FROM xile_federal_owner_review_v1 a WHERE a.owner_uid=d.owner_uid AND a.subject=d.subject AND a.subject_digest=d.subject_digest)
 );
END;
CREATE TRIGGER IF NOT EXISTS xile_owner_territory_proof_no_update BEFORE UPDATE ON xile_official_owner_territory_proof
BEGIN SELECT RAISE(ABORT,'owner_territory_proof_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_owner_territory_proof_no_delete BEFORE DELETE ON xile_official_owner_territory_proof
BEGIN SELECT RAISE(ABORT,'owner_territory_proof_immutable'); END;
