-- Additive World D1 candidate. No seed/backfill. Restricted release operator
-- locks the approved eligibility digest before nominations and the signed
-- ordered-slate digest between basis publication and sealing (atomic batch).
CREATE TABLE IF NOT EXISTS xile_chamber_release_pin (
 contest_id TEXT NOT NULL REFERENCES xile_chamber_contest(contest_id),
 kind TEXT NOT NULL CHECK(kind IN ('eligibility','slate')),
 digest TEXT NOT NULL CHECK(length(digest)=64 AND digest NOT GLOB '*[^a-f0-9]*'),
 PRIMARY KEY(contest_id,kind)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_chamber_pin_guard BEFORE INSERT ON xile_chamber_release_pin
BEGIN
 SELECT RAISE(ABORT,'chamber_pin_conflict') WHERE
 EXISTS(SELECT 1 FROM xile_chamber_release_pin WHERE contest_id=NEW.contest_id AND kind=NEW.kind)
 OR NOT EXISTS(SELECT 1 FROM xile_chamber_contest c CROSS JOIN xile_world_now w WHERE
   c.contest_id=NEW.contest_id AND w.rate=50 AND w.world_ms>=c.frozen_world_ms
   AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop WHERE contest_id=c.contest_id)
   AND NOT EXISTS(SELECT 1 FROM xile_chamber_ballot_seal WHERE contest_id=c.contest_id)
   AND ((NEW.kind='eligibility' AND w.world_ms<c.nomination_opens_ms)
   OR (NEW.kind='slate' AND w.world_ms>=c.nomination_closes_ms AND w.world_ms<c.polls_open_ms
     AND EXISTS(SELECT 1 FROM xile_chamber_release_pin WHERE contest_id=c.contest_id AND kind='eligibility')
     AND EXISTS(SELECT 1 FROM xile_chamber_ballot_basis WHERE contest_id=c.contest_id AND ballot_format='one-of-two-v1'))));
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_pin_no_update BEFORE UPDATE ON xile_chamber_release_pin
BEGIN SELECT RAISE(ABORT,'chamber_pin_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_pin_no_delete BEFORE DELETE ON xile_chamber_release_pin
BEGIN SELECT RAISE(ABORT,'chamber_pin_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_signed_seal BEFORE INSERT ON xile_chamber_ballot_seal
WHEN EXISTS(SELECT 1 FROM xile_chamber_release_pin WHERE contest_id=NEW.contest_id AND kind='eligibility')
 AND NOT EXISTS(SELECT 1 FROM xile_chamber_release_pin WHERE contest_id=NEW.contest_id AND kind='slate')
BEGIN SELECT RAISE(ABORT,'chamber_slate_pin_required'); END;

