-- Append-only game-world contest visibility governance. Apply only after both
-- signed ballot families; never modifies an accepted ballot or signature.
CREATE TABLE IF NOT EXISTS xile_formal_contest_owner_action (
  kind TEXT NOT NULL CHECK(kind IN ('parliamentary','presidential')),
  contest_id TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK(revision IN (1,2)),
  action TEXT NOT NULL CHECK(action IN ('cancel','delete')),
  owner_uid TEXT NOT NULL,
  request_id TEXT NOT NULL,
  decided_utc_ms INTEGER NOT NULL,
  PRIMARY KEY(kind,contest_id,revision),
  UNIQUE(owner_uid,request_id)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_formal_owner_action_guard BEFORE INSERT ON xile_formal_contest_owner_action
BEGIN
 SELECT RAISE(ABORT,'formal_owner_missing_contest') WHERE
  (NEW.kind='parliamentary' AND NOT EXISTS(SELECT 1 FROM xile_chamber_ballot_seal s WHERE s.contest_id=NEW.contest_id))
  OR (NEW.kind='presidential' AND NOT EXISTS(SELECT 1 FROM xile_presidential_ballot_pin p WHERE p.contest_id=NEW.contest_id AND p.owner_uid=NEW.owner_uid));
 SELECT RAISE(ABORT,'formal_owner_action_stale') WHERE NEW.revision <>
  coalesce((SELECT max(a.revision) FROM xile_formal_contest_owner_action a WHERE a.kind=NEW.kind AND a.contest_id=NEW.contest_id),0)+1
  OR EXISTS(SELECT 1 FROM xile_formal_contest_owner_action a WHERE a.kind=NEW.kind AND a.contest_id=NEW.contest_id AND a.action='delete')
  OR (NEW.action='cancel' AND NEW.revision<>1);
END;
CREATE TRIGGER IF NOT EXISTS xile_formal_owner_action_no_update BEFORE UPDATE ON xile_formal_contest_owner_action
BEGIN SELECT RAISE(ABORT,'formal_owner_action_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_formal_owner_action_no_delete BEFORE DELETE ON xile_formal_contest_owner_action
BEGIN SELECT RAISE(ABORT,'formal_owner_action_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_formal_owner_stop_chamber BEFORE INSERT ON xile_chamber_ballot_receipt
 WHEN EXISTS(SELECT 1 FROM xile_formal_contest_owner_action a WHERE a.kind='parliamentary' AND a.contest_id=NEW.contest_id)
BEGIN SELECT RAISE(ABORT,'formal_contest_stopped'); END;
CREATE TRIGGER IF NOT EXISTS xile_formal_owner_stop_presidential BEFORE INSERT ON xile_presidential_receipt
 WHEN EXISTS(SELECT 1 FROM xile_formal_contest_owner_action a WHERE a.kind='presidential' AND a.contest_id=NEW.contest_id)
BEGIN SELECT RAISE(ABORT,'formal_contest_stopped'); END;
