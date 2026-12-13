-- Offline proof schema only. No updates to accounts, wallet, real products, etc.
CREATE TABLE IF NOT EXISTS proof_origin (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1), initial_clock TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS proof_state (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1),
  last_seq INTEGER NOT NULL CHECK(last_seq>=0),
  last_closed_day INTEGER NOT NULL, projection TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS proof_batch (
  id INTEGER PRIMARY KEY, snapshot TEXT NOT NULL, day_limit INTEGER NOT NULL,
  commands TEXT NOT NULL,
  first_seq INTEGER NOT NULL UNIQUE, last_seq INTEGER NOT NULL UNIQUE CHECK(last_seq>=first_seq)
);
CREATE TABLE IF NOT EXISTS proof_event (
  seq INTEGER PRIMARY KEY CHECK(seq>=1), receipt TEXT NOT NULL UNIQUE,
  batch INTEGER NOT NULL REFERENCES proof_batch(id),
  subject_cid TEXT, kind TEXT NOT NULL, period INTEGER, world_ms INTEGER NOT NULL,
  body TEXT NOT NULL,
  CHECK((kind='close_day' AND subject_cid IS NULL AND period IS NOT NULL)
     OR (kind IN ('move','collect','deliver') AND subject_cid IS NOT NULL))
);
-- At most one close receipt per day; a speed change never alters this key.
CREATE UNIQUE INDEX IF NOT EXISTS proof_single_close ON proof_event(period) WHERE kind='close_day';
CREATE TRIGGER IF NOT EXISTS proof_no_event_update BEFORE UPDATE ON proof_event
BEGIN SELECT RAISE(ABORT,'Proof events are append only'); END;
CREATE TRIGGER IF NOT EXISTS proof_no_event_delete BEFORE DELETE ON proof_event
BEGIN SELECT RAISE(ABORT,'Proof events are append only'); END;
