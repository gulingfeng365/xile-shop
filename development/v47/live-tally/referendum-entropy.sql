-- Additive isolated entropy storage. Apply after certification-persistence.sql.
-- The Worker seals its private model lock with the server vault; this DB never
-- stores a plaintext seed. Publication/access policy is an upstream boundary.
CREATE TABLE IF NOT EXISTS xile_ref_entropy_lock (
  contest_id TEXT PRIMARY KEY NOT NULL CHECK(length(contest_id) BETWEEN 1 AND 64 AND contest_id NOT GLOB '*[^A-Za-z0-9_-]*'),
  request_digest TEXT NOT NULL CHECK(length(request_digest)=64 AND request_digest NOT GLOB '*[^a-f0-9]*'),
  commitment TEXT NOT NULL CHECK(length(commitment)=64 AND commitment NOT GLOB '*[^a-f0-9]*'),
  public_lock_json TEXT NOT NULL CHECK(length(public_lock_json)<=4096 AND json_valid(public_lock_json)
    AND json_type(public_lock_json)='object' AND json_type(public_lock_json,'$.seed') IS NULL
    AND json_extract(public_lock_json,'$.id') IS contest_id AND json_extract(public_lock_json,'$.commitment') IS commitment),
  sealed_lock TEXT NOT NULL CHECK(length(sealed_lock) BETWEEN 90 AND 32768)
) STRICT, WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS xile_ref_entropy_lock_insert BEFORE INSERT ON xile_ref_entropy_lock
WHEN EXISTS(SELECT 1 FROM xile_ref_entropy_lock q WHERE q.contest_id=NEW.contest_id) BEGIN
  SELECT RAISE(IGNORE);
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_entropy_lock_update BEFORE UPDATE ON xile_ref_entropy_lock BEGIN
  SELECT RAISE(ABORT,'immutable entropy commitment');
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_entropy_lock_delete BEFORE DELETE ON xile_ref_entropy_lock BEGIN
  SELECT RAISE(ABORT,'immutable entropy commitment');
END;

CREATE TABLE IF NOT EXISTS xile_ref_entropy_reveal_audit (
  contest_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_entropy_lock(contest_id),
  commitment TEXT NOT NULL CHECK(length(commitment)=64 AND commitment NOT GLOB '*[^a-f0-9]*'),
  certificate_digest TEXT NOT NULL CHECK(length(certificate_digest)=64 AND certificate_digest NOT GLOB '*[^a-f0-9]*'),
  reveal_digest TEXT NOT NULL CHECK(length(reveal_digest)=64 AND reveal_digest NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS xile_ref_entropy_reveal_insert BEFORE INSERT ON xile_ref_entropy_reveal_audit BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_entropy_reveal_audit r WHERE r.contest_id=NEW.contest_id
    AND r.commitment=NEW.commitment AND r.certificate_digest=NEW.certificate_digest AND r.reveal_digest=NEW.reveal_digest) THEN RAISE(IGNORE) END;
  SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_entropy_reveal_audit r WHERE r.contest_id=NEW.contest_id)
    THEN RAISE(ABORT,'conflicting entropy reveal') END;
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM xile_ref_entropy_lock q JOIN xile_new_referendum e ON e.id=q.contest_id
    JOIN xile_ref_certificate c ON c.election_id=e.id WHERE q.contest_id=NEW.contest_id
      AND q.commitment=e.commitment AND q.commitment=NEW.commitment AND c.evidence_digest=NEW.certificate_digest
      AND e.closed_by_ms IS NOT NULL) THEN RAISE(ABORT,'entropy reveal requires matching certificate') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_entropy_reveal_update BEFORE UPDATE ON xile_ref_entropy_reveal_audit BEGIN
  SELECT RAISE(ABORT,'immutable entropy reveal');
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_entropy_reveal_delete BEFORE DELETE ON xile_ref_entropy_reveal_audit BEGIN
  SELECT RAISE(ABORT,'immutable entropy reveal');
END;
