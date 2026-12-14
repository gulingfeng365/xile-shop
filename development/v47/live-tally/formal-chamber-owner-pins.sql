-- Opt-in for new owner-governed parliamentary contests only.
-- Official legacy and historical releases retain their signed custody path.
CREATE TABLE IF NOT EXISTS xile_chamber_owner_release_mode (
 contest_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_chamber_contest(contest_id),
 owner_uid TEXT NOT NULL,
 mode TEXT NOT NULL CHECK(mode='authenticated-site-owner/v1')
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_chamber_owner_release_evidence (
 contest_id TEXT NOT NULL REFERENCES xile_chamber_owner_release_mode(contest_id),
 kind TEXT NOT NULL CHECK(kind IN ('eligibility','slate')),
 digest TEXT NOT NULL CHECK(length(digest)=64 AND digest NOT GLOB '*[^a-f0-9]*'),
 technical_evidence_digest TEXT NOT NULL CHECK(length(technical_evidence_digest)=64 AND technical_evidence_digest NOT GLOB '*[^a-f0-9]*' AND technical_evidence_digest<>digest),
 review_revision INTEGER NOT NULL CHECK(review_revision>=1),
 PRIMARY KEY(contest_id,kind)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_chamber_owner_release_mode_append BEFORE INSERT ON xile_chamber_owner_release_mode
WHEN EXISTS(SELECT 1 FROM xile_chamber_owner_release_mode WHERE contest_id=NEW.contest_id)
 OR EXISTS(SELECT 1 FROM xile_chamber_release_pin WHERE contest_id=NEW.contest_id)
 OR NOT EXISTS(SELECT 1 FROM xile_chamber_contest WHERE contest_id=NEW.contest_id AND tier='federal')
BEGIN SELECT RAISE(ABORT,'chamber_owner_mode_conflict'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_owner_release_mode_no_update BEFORE UPDATE ON xile_chamber_owner_release_mode
BEGIN SELECT RAISE(ABORT,'chamber_owner_mode_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_owner_release_mode_no_delete BEFORE DELETE ON xile_chamber_owner_release_mode
BEGIN SELECT RAISE(ABORT,'chamber_owner_mode_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_owner_release_evidence_append BEFORE INSERT ON xile_chamber_owner_release_evidence
WHEN EXISTS(SELECT 1 FROM xile_chamber_owner_release_evidence WHERE contest_id=NEW.contest_id AND kind=NEW.kind)
 OR NOT EXISTS(SELECT 1 FROM xile_chamber_owner_release_mode WHERE contest_id=NEW.contest_id)
BEGIN SELECT RAISE(ABORT,'chamber_owner_evidence_conflict'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_owner_release_evidence_no_update BEFORE UPDATE ON xile_chamber_owner_release_evidence
BEGIN SELECT RAISE(ABORT,'chamber_owner_evidence_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_owner_release_evidence_no_delete BEFORE DELETE ON xile_chamber_owner_release_evidence
BEGIN SELECT RAISE(ABORT,'chamber_owner_evidence_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_owner_pin_approval BEFORE INSERT ON xile_chamber_release_pin
WHEN EXISTS(SELECT 1 FROM xile_chamber_owner_release_mode WHERE contest_id=NEW.contest_id)
 AND NOT EXISTS(
  SELECT 1 FROM xile_chamber_owner_release_evidence e JOIN xile_chamber_owner_release_mode g USING(contest_id)
  JOIN xile_federal_owner_review_v1 d ON d.owner_uid=g.owner_uid AND d.subject_digest=NEW.digest
   AND d.subject=CASE NEW.kind WHEN 'slate' THEN 'candidate-slate' ELSE 'voter-eligibility' END
   AND d.revision=e.review_revision AND d.decision='approve'
  WHERE e.contest_id=NEW.contest_id AND e.kind=NEW.kind AND e.digest=NEW.digest
   AND NOT EXISTS(SELECT 1 FROM xile_federal_owner_review_v1 x WHERE x.owner_uid=d.owner_uid AND x.subject=d.subject
     AND x.subject_digest=d.subject_digest AND x.revision>d.revision))
BEGIN SELECT RAISE(ABORT,'chamber_owner_release_approval_withdrawn'); END;
