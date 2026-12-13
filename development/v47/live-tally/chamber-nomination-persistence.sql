-- Additive candidate, ISOLATED TEST ONLY at present. Designed for the dedicated
-- World D1 that already owns xile_world_now/xile_world_floor, NOT historical
-- ballot tables, XILE_DB or a second clock. No seeded contests, offices or CIDs.
-- Privileged control plane alone may publish contests, import verified office
-- terms, change person history heads or end a nomination; application API may
-- call the constrained nomination adapter, never expose the raw D1 binding.
CREATE TABLE IF NOT EXISTS xile_chamber_contest (
  contest_id TEXT PRIMARY KEY,
  period_id TEXT NOT NULL,
  scope_id TEXT NOT NULL,
  tier TEXT NOT NULL CHECK(tier IN ('federal','state','city','district')),
  rule_version TEXT NOT NULL,
  roster_revision TEXT NOT NULL,
  directory_revision TEXT NOT NULL,
  frozen_world_ms INTEGER NOT NULL CHECK(frozen_world_ms>=0),
  nomination_opens_ms INTEGER NOT NULL,
  nomination_closes_ms INTEGER NOT NULL,
  polls_open_ms INTEGER NOT NULL,
  polls_close_ms INTEGER NOT NULL,
  term_starts_ms INTEGER NOT NULL,
  term_ends_ms INTEGER NOT NULL CHECK(term_ends_ms<=253402214399999),
  CHECK(frozen_world_ms<=nomination_opens_ms AND nomination_opens_ms<nomination_closes_ms
    AND nomination_closes_ms<=polls_open_ms AND polls_open_ms<polls_close_ms
    AND polls_close_ms<=term_starts_ms AND term_starts_ms<term_ends_ms)
) STRICT, WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS xile_chamber_contest_stop (
  contest_id TEXT PRIMARY KEY REFERENCES xile_chamber_contest(contest_id),
  stopped_at_ms INTEGER NOT NULL,
  control_ref TEXT NOT NULL CHECK(length(control_ref) BETWEEN 1 AND 96)
) STRICT, WITHOUT ROWID;

-- One globally fenced head per CID for authoritative affiliation, nomination,
-- and office changes. The history adapter reads this head and all facts via one
-- primary snapshot. Trusted affiliation updates must increment it in their
-- own atomic write; no client may choose or advance its value.
CREATE TABLE IF NOT EXISTS xile_chamber_history_head (
  cid TEXT PRIMARY KEY,
  revision INTEGER NOT NULL CHECK(revision BETWEEN 1 AND 9007199254740990)
) STRICT, WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS xile_chamber_nomination (
  nomination_id TEXT PRIMARY KEY,
  contest_id TEXT NOT NULL REFERENCES xile_chamber_contest(contest_id),
  cid TEXT NOT NULL REFERENCES xile_chamber_history_head(cid),
  source TEXT NOT NULL CHECK(source IN ('player','npc')),
  actor_tag TEXT NOT NULL CHECK(length(actor_tag)=64 AND actor_tag NOT GLOB '*[^0-9a-f]*'),
  request_id TEXT NOT NULL CHECK(length(request_id) BETWEEN 1 AND 96),
  lane TEXT NOT NULL CHECK(lane IN ('reserved-independent','party-list')),
  slate_id TEXT,
  history_revision INTEGER NOT NULL CHECK(history_revision BETWEEN 1 AND 9007199254740990),
  period_id TEXT NOT NULL,
  scope_id TEXT NOT NULL,
  rule_version TEXT NOT NULL,
  roster_revision TEXT NOT NULL,
  directory_revision TEXT NOT NULL,
  frozen_world_ms INTEGER NOT NULL,
  checked_world_ms INTEGER NOT NULL,
  valid_until_world_ms INTEGER NOT NULL,
  accepted_world_ms INTEGER NOT NULL,
  CHECK((lane='reserved-independent' AND slate_id IS NULL) OR
        (lane='party-list' AND slate_id IS NOT NULL AND length(slate_id) BETWEEN 1 AND 96)),
  UNIQUE(cid,request_id)
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_chamber_nom_cid ON xile_chamber_nomination(cid,contest_id);

CREATE TABLE IF NOT EXISTS xile_chamber_nomination_end (
  nomination_id TEXT PRIMARY KEY REFERENCES xile_chamber_nomination(nomination_id),
  history_revision INTEGER NOT NULL,
  ended_world_ms INTEGER NOT NULL,
  disposition TEXT NOT NULL CHECK(disposition IN ('withdrawn','rejected','not-elected','awarded')),
  control_ref TEXT NOT NULL CHECK(length(control_ref) BETWEEN 1 AND 96)
) STRICT, WITHOUT ROWID;

-- A previously certified office is an input from the privileged office ledger,
-- not an effect of nomination. No official result or certificate is issued here.
CREATE TABLE IF NOT EXISTS xile_chamber_office_term (
  office_id TEXT PRIMARY KEY,
  cid TEXT NOT NULL REFERENCES xile_chamber_history_head(cid),
  scope_id TEXT NOT NULL,
  tier TEXT NOT NULL CHECK(tier IN ('federal','state','city','district')),
  term_starts_ms INTEGER NOT NULL CHECK(term_starts_ms>=0),
  term_ends_ms INTEGER NOT NULL CHECK(term_ends_ms<=253402214399999 AND term_starts_ms<term_ends_ms),
  certificate_ref TEXT NOT NULL CHECK(length(certificate_ref) BETWEEN 1 AND 96),
  history_revision INTEGER NOT NULL
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_chamber_office_cid ON xile_chamber_office_term(cid,term_ends_ms,term_starts_ms);

CREATE TRIGGER IF NOT EXISTS xile_chamber_contest_existing
BEFORE INSERT ON xile_chamber_contest WHEN EXISTS(SELECT 1 FROM xile_chamber_contest WHERE contest_id=NEW.contest_id)
BEGIN SELECT RAISE(ABORT,'xile_chamber_contest_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_contest_no_update BEFORE UPDATE ON xile_chamber_contest
BEGIN SELECT RAISE(ABORT,'xile_chamber_contest_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_contest_no_delete BEFORE DELETE ON xile_chamber_contest
BEGIN SELECT RAISE(ABORT,'xile_chamber_contest_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_stop_insert BEFORE INSERT ON xile_chamber_contest_stop
BEGIN
  SELECT RAISE(ABORT,'xile_chamber_contest_stop_invalid') WHERE
   EXISTS(SELECT 1 FROM xile_chamber_contest_stop WHERE contest_id=NEW.contest_id)
   OR NOT EXISTS(SELECT 1 FROM xile_world_now w WHERE w.world_ms=NEW.stopped_at_ms);
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_stop_no_update BEFORE UPDATE ON xile_chamber_contest_stop
BEGIN SELECT RAISE(ABORT,'xile_chamber_contest_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_stop_no_delete BEFORE DELETE ON xile_chamber_contest_stop
BEGIN SELECT RAISE(ABORT,'xile_chamber_contest_immutable'); END;

CREATE TRIGGER IF NOT EXISTS xile_chamber_head_insert BEFORE INSERT ON xile_chamber_history_head
BEGIN
  SELECT RAISE(ABORT,'xile_chamber_history_head_invalid') WHERE NEW.revision<>1 OR
   EXISTS(SELECT 1 FROM xile_chamber_history_head WHERE cid=NEW.cid);
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_head_advance BEFORE UPDATE ON xile_chamber_history_head
BEGIN
  SELECT RAISE(ABORT,'xile_chamber_history_head_invalid') WHERE NEW.cid<>OLD.cid OR NEW.revision<>OLD.revision+1;
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_head_no_delete BEFORE DELETE ON xile_chamber_history_head
BEGIN SELECT RAISE(ABORT,'xile_chamber_history_head_invalid'); END;

CREATE TRIGGER IF NOT EXISTS xile_chamber_nomination_guard BEFORE INSERT ON xile_chamber_nomination
BEGIN
  SELECT RAISE(ABORT,'xile_chamber_duplicate_request') WHERE EXISTS(
    SELECT 1 FROM xile_chamber_nomination WHERE (cid=NEW.cid AND request_id=NEW.request_id)
      OR nomination_id=NEW.nomination_id);
  SELECT RAISE(ABORT,'xile_chamber_stale_history') WHERE NOT EXISTS(
    SELECT 1 FROM xile_chamber_history_head WHERE cid=NEW.cid AND revision=NEW.history_revision);
  SELECT RAISE(ABORT,'xile_chamber_stale_contest_or_clock') WHERE NOT EXISTS(
    SELECT 1 FROM xile_chamber_contest c CROSS JOIN xile_world_now w
    WHERE c.contest_id=NEW.contest_id
      AND c.period_id=NEW.period_id AND c.scope_id=NEW.scope_id
      AND c.rule_version=NEW.rule_version AND c.roster_revision=NEW.roster_revision
      AND c.directory_revision=NEW.directory_revision AND c.frozen_world_ms=NEW.frozen_world_ms
      AND w.world_ms=NEW.accepted_world_ms
      AND c.nomination_opens_ms<=NEW.checked_world_ms AND NEW.checked_world_ms<=w.world_ms
      AND w.world_ms<c.nomination_closes_ms AND c.nomination_closes_ms=NEW.valid_until_world_ms
      AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop s WHERE s.contest_id=c.contest_id));
  SELECT RAISE(ABORT,'xile_chamber_overlapping_office') WHERE EXISTS(
    SELECT 1 FROM xile_chamber_office_term o JOIN xile_chamber_contest c ON c.contest_id=NEW.contest_id
      WHERE o.cid=NEW.cid AND o.term_starts_ms<c.term_ends_ms AND o.term_ends_ms>c.term_starts_ms);
  SELECT RAISE(ABORT,'xile_chamber_overlapping_nomination') WHERE EXISTS(
    SELECT 1 FROM xile_chamber_nomination n
      JOIN xile_chamber_contest old ON old.contest_id=n.contest_id
      JOIN xile_chamber_contest target ON target.contest_id=NEW.contest_id
    WHERE n.cid=NEW.cid AND old.term_starts_ms<target.term_ends_ms AND old.term_ends_ms>target.term_starts_ms
      AND NOT EXISTS(SELECT 1 FROM xile_chamber_nomination_end e WHERE e.nomination_id=n.nomination_id)
      AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop s WHERE s.contest_id=n.contest_id));
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_nomination_commit AFTER INSERT ON xile_chamber_nomination
BEGIN
  UPDATE xile_chamber_history_head SET revision=revision+1 WHERE cid=NEW.cid;
  UPDATE xile_world_floor
  SET server_ms=(SELECT server_ms FROM xile_world_now),day_index=(SELECT day_index FROM xile_world_now)
  WHERE singleton=1 AND server_ms<(SELECT server_ms FROM xile_world_now);
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_nomination_no_update BEFORE UPDATE ON xile_chamber_nomination
BEGIN SELECT RAISE(ABORT,'xile_chamber_nomination_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_nomination_no_delete BEFORE DELETE ON xile_chamber_nomination
BEGIN SELECT RAISE(ABORT,'xile_chamber_nomination_immutable'); END;

CREATE TRIGGER IF NOT EXISTS xile_chamber_end_guard BEFORE INSERT ON xile_chamber_nomination_end
BEGIN
  SELECT RAISE(ABORT,'xile_chamber_end_invalid') WHERE
    EXISTS(SELECT 1 FROM xile_chamber_nomination_end WHERE nomination_id=NEW.nomination_id)
    OR NOT EXISTS(
      SELECT 1 FROM xile_chamber_nomination n
        JOIN xile_chamber_history_head h ON h.cid=n.cid
        JOIN xile_chamber_contest c ON c.contest_id=n.contest_id CROSS JOIN xile_world_now w
      WHERE n.nomination_id=NEW.nomination_id AND h.revision=NEW.history_revision
        AND w.world_ms=NEW.ended_world_ms AND n.accepted_world_ms<=w.world_ms
        AND (NEW.disposition NOT IN ('not-elected','awarded') OR c.polls_close_ms<=w.world_ms));
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_end_commit AFTER INSERT ON xile_chamber_nomination_end
BEGIN UPDATE xile_chamber_history_head SET revision=revision+1
  WHERE cid=(SELECT cid FROM xile_chamber_nomination WHERE nomination_id=NEW.nomination_id); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_end_no_update BEFORE UPDATE ON xile_chamber_nomination_end
BEGIN SELECT RAISE(ABORT,'xile_chamber_nomination_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_end_no_delete BEFORE DELETE ON xile_chamber_nomination_end
BEGIN SELECT RAISE(ABORT,'xile_chamber_nomination_immutable'); END;

CREATE TRIGGER IF NOT EXISTS xile_chamber_office_guard BEFORE INSERT ON xile_chamber_office_term
BEGIN
  SELECT RAISE(ABORT,'xile_chamber_office_immutable') WHERE EXISTS(
    SELECT 1 FROM xile_chamber_office_term WHERE office_id=NEW.office_id);
  SELECT RAISE(ABORT,'xile_chamber_stale_history') WHERE NOT EXISTS(
    SELECT 1 FROM xile_chamber_history_head WHERE cid=NEW.cid AND revision=NEW.history_revision);
  SELECT RAISE(ABORT,'xile_chamber_overlapping_office') WHERE EXISTS(
    SELECT 1 FROM xile_chamber_office_term o
      WHERE o.cid=NEW.cid AND o.term_starts_ms<NEW.term_ends_ms AND o.term_ends_ms>NEW.term_starts_ms);
  SELECT RAISE(ABORT,'xile_chamber_overlapping_nomination') WHERE EXISTS(
    SELECT 1 FROM xile_chamber_nomination n JOIN xile_chamber_contest c ON c.contest_id=n.contest_id
      WHERE n.cid=NEW.cid AND c.term_starts_ms<NEW.term_ends_ms AND c.term_ends_ms>NEW.term_starts_ms
        AND NOT EXISTS(SELECT 1 FROM xile_chamber_nomination_end e WHERE e.nomination_id=n.nomination_id)
        AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop s WHERE s.contest_id=n.contest_id));
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_office_commit AFTER INSERT ON xile_chamber_office_term
BEGIN UPDATE xile_chamber_history_head SET revision=revision+1 WHERE cid=NEW.cid; END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_office_no_update BEFORE UPDATE ON xile_chamber_office_term
BEGIN SELECT RAISE(ABORT,'xile_chamber_office_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_office_no_delete BEFORE DELETE ON xile_chamber_office_term
BEGIN SELECT RAISE(ABORT,'xile_chamber_office_immutable'); END;
