-- XILE_ELECTION_DB only: empty, dedicated D1; NEVER XILE_DB.
-- This migration creates no elections, voter rolls, results, or user records.
-- UTC ISO-8601 with fixed milliseconds and Z. Lexical ordering is chronological.
CREATE TABLE IF NOT EXISTS civic_elections (
  id TEXT PRIMARY KEY NOT NULL
    CHECK(length(id) BETWEEN 1 AND 64 AND id NOT GLOB '*[^a-zA-Z0-9_-]*'),
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 150),
  kind TEXT NOT NULL CHECK(kind IN ('election','referendum')),
  opens_at TEXT NOT NULL CHECK(length(opens_at)=24 AND opens_at IS strftime('%Y-%m-%dT%H:%M:%fZ', opens_at, '+0 days')),
  closes_at TEXT NOT NULL CHECK(length(closes_at)=24 AND closes_at IS strftime('%Y-%m-%dT%H:%M:%fZ', closes_at, '+0 days')),
  CHECK(opens_at < closes_at)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS civic_options (
  election_id TEXT NOT NULL REFERENCES civic_elections(id),
  id TEXT NOT NULL CHECK(length(id) BETWEEN 1 AND 64 AND id NOT GLOB '*[^a-zA-Z0-9_-]*'),
  label TEXT NOT NULL CHECK(length(trim(label)) BETWEEN 1 AND 100 AND label=trim(label)),
  position INTEGER NOT NULL CHECK(typeof(position)='integer' AND position BETWEEN 1 AND 20),
  PRIMARY KEY(election_id,id),
  UNIQUE(election_id,position),
  UNIQUE(election_id,label)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS civic_roll (
  election_id TEXT NOT NULL REFERENCES civic_elections(id),
  user_id TEXT NOT NULL CHECK(length(user_id) BETWEEN 1 AND 128 AND user_id=trim(user_id)),
  PRIMARY KEY(election_id,user_id)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS civic_publications (
  election_id TEXT PRIMARY KEY NOT NULL REFERENCES civic_elections(id),
  published_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) WITHOUT ROWID;
-- Operator publishes an approved, pre-registered, server-timed contest only
-- after configuring every option and eligible player. No HTTP creation path.
CREATE TRIGGER IF NOT EXISTS civic_publish_guard BEFORE INSERT ON civic_publications
BEGIN
  SELECT RAISE(ABORT,'invalid or late publication')
  WHERE EXISTS(SELECT 1 FROM civic_publications WHERE election_id=NEW.election_id)
     OR NEW.published_at<>strftime('%Y-%m-%dT%H:%M:%fZ','now')
     OR NOT EXISTS(SELECT 1 FROM civic_elections WHERE id=NEW.election_id AND opens_at>NEW.published_at)
     OR NOT EXISTS(SELECT 1 FROM civic_options WHERE election_id=NEW.election_id GROUP BY election_id HAVING count(*) BETWEEN 2 AND 20 AND max(position)=count(*))
     OR NOT EXISTS(SELECT 1 FROM civic_roll WHERE election_id=NEW.election_id);
END;
CREATE TRIGGER IF NOT EXISTS civic_publish_lock_u BEFORE UPDATE ON civic_publications
BEGIN
  SELECT RAISE(ABORT,'publication is immutable');
END;
CREATE TRIGGER IF NOT EXISTS civic_publish_lock_d BEFORE DELETE ON civic_publications
BEGIN
  SELECT RAISE(ABORT,'publication is immutable');
END;
-- Include INSERT guards to prevent INSERT OR REPLACE from changing a live rule.
CREATE TRIGGER IF NOT EXISTS civic_lock_ei BEFORE INSERT ON civic_elections
WHEN EXISTS(SELECT 1 FROM civic_publications WHERE election_id=NEW.id)
BEGIN
  SELECT RAISE(ABORT,'published contest is immutable');
END;
CREATE TRIGGER IF NOT EXISTS civic_lock_eu BEFORE UPDATE ON civic_elections
WHEN EXISTS(SELECT 1 FROM civic_publications WHERE election_id IN (OLD.id,NEW.id))
BEGIN
  SELECT RAISE(ABORT,'published contest is immutable');
END;
CREATE TRIGGER IF NOT EXISTS civic_lock_ed BEFORE DELETE ON civic_elections
WHEN EXISTS(SELECT 1 FROM civic_publications WHERE election_id=OLD.id)
BEGIN
  SELECT RAISE(ABORT,'published contest is immutable');
END;
CREATE TRIGGER IF NOT EXISTS civic_lock_oi BEFORE INSERT ON civic_options
WHEN EXISTS(SELECT 1 FROM civic_publications WHERE election_id=NEW.election_id)
BEGIN
  SELECT RAISE(ABORT,'published options are immutable');
END;
CREATE TRIGGER IF NOT EXISTS civic_lock_ou BEFORE UPDATE ON civic_options
WHEN EXISTS(SELECT 1 FROM civic_publications WHERE election_id IN (OLD.election_id,NEW.election_id))
BEGIN
  SELECT RAISE(ABORT,'published options are immutable');
END;
CREATE TRIGGER IF NOT EXISTS civic_lock_od BEFORE DELETE ON civic_options
WHEN EXISTS(SELECT 1 FROM civic_publications WHERE election_id=OLD.election_id)
BEGIN
  SELECT RAISE(ABORT,'published options are immutable');
END;
CREATE TRIGGER IF NOT EXISTS civic_lock_ri BEFORE INSERT ON civic_roll
WHEN EXISTS(SELECT 1 FROM civic_publications WHERE election_id=NEW.election_id)
BEGIN
  SELECT RAISE(ABORT,'published roster is immutable');
END;
CREATE TRIGGER IF NOT EXISTS civic_lock_ru BEFORE UPDATE ON civic_roll
WHEN EXISTS(SELECT 1 FROM civic_publications WHERE election_id IN (OLD.election_id,NEW.election_id))
BEGIN
  SELECT RAISE(ABORT,'published roster is immutable');
END;
CREATE TRIGGER IF NOT EXISTS civic_lock_rd BEFORE DELETE ON civic_roll
WHEN EXISTS(SELECT 1 FROM civic_publications WHERE election_id=OLD.election_id)
BEGIN
  SELECT RAISE(ABORT,'published roster is immutable');
END;
-- Receipts and ballots share no voter key, timestamp, request id, or row number.
-- This protects the public API, NOT against privileged service logs/operators.
CREATE TABLE IF NOT EXISTS civic_receipts (
  election_id TEXT NOT NULL REFERENCES civic_publications(election_id),
  user_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL CHECK(length(fingerprint)=64 AND fingerprint NOT GLOB '*[^0-9a-f]*'),
  PRIMARY KEY(election_id,user_id),
  FOREIGN KEY(election_id,user_id) REFERENCES civic_roll(election_id,user_id)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS civic_ballots (
  election_id TEXT NOT NULL REFERENCES civic_publications(election_id),
  nonce TEXT NOT NULL CHECK(length(nonce)=32 AND nonce NOT GLOB '*[^0-9a-f]*'),
  option_id TEXT NOT NULL,
  PRIMARY KEY(election_id,nonce),
  FOREIGN KEY(election_id,option_id) REFERENCES civic_options(election_id,id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS civic_count ON civic_ballots(election_id,option_id);
CREATE TRIGGER IF NOT EXISTS civic_receipt_guard BEFORE INSERT ON civic_receipts
BEGIN
  SELECT RAISE(ABORT,'invalid receipt') WHERE
    NOT EXISTS(SELECT 1 FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id
      JOIN civic_roll r ON r.election_id=e.id WHERE e.id=NEW.election_id AND r.user_id=NEW.user_id
      AND e.opens_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') AND strftime('%Y-%m-%dT%H:%M:%fZ','now')<e.closes_at)
    OR EXISTS(SELECT 1 FROM civic_receipts WHERE election_id=NEW.election_id AND user_id=NEW.user_id);
END;
CREATE TRIGGER IF NOT EXISTS civic_ballot_guard BEFORE INSERT ON civic_ballots
BEGIN
  SELECT RAISE(ABORT,'invalid ballot') WHERE
    NOT EXISTS(SELECT 1 FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id
      JOIN civic_options o ON o.election_id=e.id WHERE e.id=NEW.election_id AND o.id=NEW.option_id
      AND e.opens_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') AND strftime('%Y-%m-%dT%H:%M:%fZ','now')<e.closes_at)
    OR EXISTS(SELECT 1 FROM civic_ballots WHERE election_id=NEW.election_id AND nonce=NEW.nonce);
END;
CREATE TRIGGER IF NOT EXISTS civic_lock_bu BEFORE UPDATE ON civic_ballots
BEGIN
  SELECT RAISE(ABORT,'ballots are immutable');
END;
CREATE TRIGGER IF NOT EXISTS civic_lock_bd BEFORE DELETE ON civic_ballots
BEGIN
  SELECT RAISE(ABORT,'ballots are immutable');
END;
CREATE TRIGGER IF NOT EXISTS civic_lock_cu BEFORE UPDATE ON civic_receipts
BEGIN
  SELECT RAISE(ABORT,'receipts are immutable');
END;
CREATE TRIGGER IF NOT EXISTS civic_lock_cd BEFORE DELETE ON civic_receipts
BEGIN
  SELECT RAISE(ABORT,'receipts are immutable');
END;
-- The only application write. If either INSERT fails, both roll back at once.
CREATE VIEW IF NOT EXISTS civic_cast AS
  SELECT NULL AS election_id,NULL AS user_id,NULL AS fingerprint,NULL AS option_id WHERE 0;
CREATE TRIGGER IF NOT EXISTS civic_cast_once INSTEAD OF INSERT ON civic_cast
BEGIN
  INSERT INTO civic_receipts(election_id,user_id,fingerprint)
    VALUES(NEW.election_id,NEW.user_id,NEW.fingerprint);
  INSERT INTO civic_ballots(election_id,nonce,option_id)
    VALUES(NEW.election_id,lower(hex(randomblob(16))),NEW.option_id);
END;
