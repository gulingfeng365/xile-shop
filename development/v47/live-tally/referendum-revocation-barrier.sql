-- Additive, election D1 only, after schema.sql, certification-persistence.sql
-- and referendum-publication-persistence.sql. No change to historical civic_*.
-- Revocation is authorization-sensitive: the caller must verify owner + session.
-- A withdrawal may win until certification commits. Never erase cast evidence.
-- Recheck predicates in the write, not just in a previous Worker read.

CREATE TRIGGER IF NOT EXISTS xile_ref_guard_event_replace
BEFORE INSERT ON xile_new_referendum
WHEN EXISTS (SELECT 1 FROM xile_new_referendum WHERE id=NEW.id)
BEGIN
  SELECT RAISE(ABORT,'immutable referendum event');
END;

CREATE TRIGGER IF NOT EXISTS xile_ref_guard_close
BEFORE UPDATE OF closed_by_ms ON xile_new_referendum
WHEN NOT EXISTS (SELECT 1 FROM xile_ref_publication_seal WHERE election_id=OLD.id)
  OR EXISTS (SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=OLD.id)
BEGIN
  SELECT RAISE(ABORT,'referendum close requires active seal');
END;

CREATE TRIGGER IF NOT EXISTS xile_ref_guard_progress
BEFORE INSERT ON xile_new_referendum_progress
WHEN NOT EXISTS (SELECT 1 FROM xile_ref_publication_seal WHERE election_id=NEW.election_id)
  OR EXISTS (SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=NEW.election_id)
BEGIN
  SELECT RAISE(ABORT,'referendum count requires active seal');
END;

-- Includes player receipts and a direct proof-only write to an existing count.
CREATE TRIGGER IF NOT EXISTS xile_ref_guard_receipt
BEFORE INSERT ON xile_ref_receipt_proof
WHEN NOT EXISTS (SELECT 1 FROM xile_ref_publication_seal WHERE election_id=NEW.election_id)
  OR EXISTS (SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=NEW.election_id)
BEGIN
  SELECT RAISE(ABORT,'referendum proof requires active seal');
END;

CREATE TRIGGER IF NOT EXISTS xile_ref_guard_certify
BEFORE INSERT ON xile_ref_certificate
WHEN NOT EXISTS (SELECT 1 FROM xile_ref_publication_seal WHERE election_id=NEW.election_id)
  OR EXISTS (SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=NEW.election_id)
BEGIN
  SELECT RAISE(ABORT,'referendum certification requires active seal');
END;

-- Existing law also allows withdrawing a pending approval before publication.
-- Once a certificate commits, even a stale queued withdrawal cannot hide it.
CREATE TRIGGER IF NOT EXISTS xile_ref_guard_certified_history
BEFORE INSERT ON xile_ref_publication_revoked
WHEN EXISTS (SELECT 1 FROM xile_ref_certificate WHERE election_id=NEW.election_id)
BEGIN
  SELECT RAISE(ABORT,'certified referendum cannot be revoked');
END;

-- SQLite REPLACE can bypass BEFORE DELETE with recursive_triggers=OFF.
-- After certification, preserve even the original counted_ms. A retried ingest
-- may use a later timestamp; permit its identical digest and totals as a no-op.
CREATE TRIGGER IF NOT EXISTS xile_ref_guard_certified_counts
BEFORE INSERT ON xile_new_referendum_progress
WHEN EXISTS (SELECT 1 FROM xile_ref_certificate WHERE election_id=NEW.election_id)
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM xile_new_referendum_progress p
    WHERE p.election_id=NEW.election_id AND p.source=NEW.source AND p.part=NEW.part
      AND p.digest=NEW.digest AND p.registered=NEW.registered
      AND p.yes=NEW.yes AND p.no=NEW.no AND p.invalid=NEW.invalid AND p.blank=NEW.blank
  ) THEN RAISE(IGNORE) END;
  SELECT RAISE(ABORT,'immutable certified count');
END;

CREATE TRIGGER IF NOT EXISTS xile_ref_guard_insert_closed
BEFORE INSERT ON xile_new_referendum
WHEN NEW.closed_by_ms IS NOT NULL
BEGIN
  SELECT RAISE(ABORT,'immutable referendum event: cannot insert preclosed');
END;
