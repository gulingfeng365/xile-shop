-- XILE_ELECTION_DB only, after official-r-launch-pending.sql. Evidence
-- digest only: the World exporter must retain the signed originals. Historical
-- records are not synthesized, backfilled, or modified.
CREATE TABLE IF NOT EXISTS xile_ref_national_lifecycle (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_national_drafts(election_id),
 basis_digest TEXT NOT NULL CHECK(length(basis_digest)=64 AND basis_digest NOT GLOB '*[^0-9a-f]*'),
 lifecycle_digest TEXT NOT NULL UNIQUE CHECK(length(lifecycle_digest)=64 AND lifecycle_digest NOT GLOB '*[^0-9a-f]*')
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_lifecycle_once BEFORE INSERT ON xile_ref_national_lifecycle
BEGIN
 SELECT RAISE(ABORT,'conflicting lifecycle evidence') WHERE
 EXISTS(SELECT 1 FROM xile_ref_national_lifecycle WHERE election_id=NEW.election_id OR lifecycle_digest=NEW.lifecycle_digest)
 OR EXISTS(SELECT 1 FROM xile_ref_national_fences WHERE election_id=NEW.election_id)
 OR EXISTS(SELECT 1 FROM xile_ref_publication_approval WHERE election_id=NEW.election_id);
END;
CREATE TRIGGER IF NOT EXISTS xile_lifecycle_require BEFORE INSERT ON xile_ref_national_fences
BEGIN
 SELECT RAISE(ABORT,'missing lifecycle attestation') WHERE NOT EXISTS(
  SELECT 1 FROM xile_ref_national_lifecycle l WHERE l.election_id=NEW.election_id AND l.basis_digest=NEW.basis_digest);
END;
CREATE TRIGGER IF NOT EXISTS xile_lifecycle_no_update BEFORE UPDATE ON xile_ref_national_lifecycle
BEGIN SELECT RAISE(ABORT,'immutable lifecycle'); END;
CREATE TRIGGER IF NOT EXISTS xile_lifecycle_no_delete BEFORE DELETE ON xile_ref_national_lifecycle
BEGIN SELECT RAISE(ABORT,'immutable lifecycle'); END;
