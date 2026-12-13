-- OFFLINE proof only. Both domains use a SINGLE temporary SQLite transaction
-- boundary. This is not a migration for the separate D1 UTC pilot.
-- World timestamps remain integers. ISO is a lossless representation for the
-- pilot's fixed-width columns, NOT a calculation of a future UTC deadline.
CREATE VIEW proof_instant AS
SELECT world_ms, server_ms, revision, rate,
 strftime('%Y-%m-%dT%H:%M:%S',world_ms/1000,'unixepoch')||
 printf('.%03dZ',world_ms%1000) AS world_iso FROM xile_world_now;

CREATE TABLE proof_deadline(
 election_id TEXT NOT NULL REFERENCES civic_elections(id),
 stage TEXT NOT NULL,
 ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 0 AND 8),
 due_ms INTEGER NOT NULL CHECK(typeof(due_ms)='integer' AND due_ms BETWEEN 1 AND 253402271999999),
 PRIMARY KEY(election_id,stage),
 UNIQUE(election_id,ordinal), UNIQUE(election_id,due_ms),
 CHECK(stage=CASE ordinal WHEN 0 THEN 'notice' WHEN 1 THEN 'registration'
  WHEN 2 THEN 'nomination' WHEN 3 THEN 'campaign' WHEN 4 THEN 'early'
  WHEN 5 THEN 'voting' WHEN 6 THEN 'count' WHEN 7 THEN 'appeal'
  WHEN 8 THEN 'archive' END)
) WITHOUT ROWID;
CREATE VIEW proof_schedule AS SELECT *,
 strftime('%Y-%m-%dT%H:%M:%S',due_ms/1000,'unixepoch')||
 printf('.%03dZ',due_ms%1000) AS due_iso FROM proof_deadline;
CREATE TRIGGER proof_calendar_insert BEFORE INSERT ON proof_deadline
BEGIN
 SELECT RAISE(ABORT,'invalid phase schedule') WHERE
   EXISTS(SELECT 1 FROM civic_publications WHERE election_id=NEW.election_id)
   OR EXISTS(SELECT 1 FROM proof_deadline d WHERE d.election_id=NEW.election_id AND
     (d.ordinal=NEW.ordinal OR d.stage=NEW.stage OR
     (d.ordinal<NEW.ordinal AND d.due_ms>=NEW.due_ms) OR
     (d.ordinal>NEW.ordinal AND d.due_ms<=NEW.due_ms)));
END;
CREATE TRIGGER proof_calendar_u BEFORE UPDATE ON proof_deadline BEGIN SELECT RAISE(ABORT,'frozen schedule'); END;
CREATE TRIGGER proof_calendar_d BEFORE DELETE ON proof_deadline BEGIN SELECT RAISE(ABORT,'frozen schedule'); END;

CREATE TRIGGER proof_complete_schedule BEFORE INSERT ON civic_publications
BEGIN
 SELECT RAISE(ABORT,'incomplete schedule') WHERE
 (SELECT count(*) FROM proof_deadline WHERE election_id=NEW.election_id)<>9
 OR NOT EXISTS (
   SELECT 1 FROM civic_elections e
     JOIN proof_schedule n ON e.id=n.election_id AND n.stage='notice'
     JOIN proof_schedule a ON e.id=a.election_id AND a.stage='early'
     JOIN proof_schedule b ON e.id=b.election_id AND b.stage='count'
   WHERE e.id=NEW.election_id AND n.due_iso=NEW.published_at
     AND a.due_iso=e.opens_at AND b.due_iso=e.closes_at);
END;

-- This records when a boundary was *observed*. It does not claim the task
-- (nomination, appeal resolution, etc.) was performed, nor fabricate past votes.
CREATE TABLE proof_crossing(
 election_id TEXT NOT NULL REFERENCES civic_publications(election_id),
 stage TEXT NOT NULL, observed_world_ms INTEGER NOT NULL,
 observed_server_ms INTEGER NOT NULL, observed_revision INTEGER NOT NULL REFERENCES xile_world_segments(revision),
 PRIMARY KEY(election_id,stage),
 FOREIGN KEY(election_id,stage) REFERENCES proof_deadline(election_id,stage)
) WITHOUT ROWID;
CREATE TRIGGER proof_crossing_guard BEFORE INSERT ON proof_crossing
BEGIN
 SELECT RAISE(ABORT,'bad checkpoint') WHERE
  EXISTS(SELECT 1 FROM proof_crossing WHERE election_id=NEW.election_id AND stage=NEW.stage)
  OR NOT EXISTS (SELECT 1 FROM proof_deadline d CROSS JOIN xile_world_now w
   WHERE d.election_id=NEW.election_id AND d.stage=NEW.stage AND d.due_ms<=w.world_ms
   AND NEW.observed_world_ms=w.world_ms AND NEW.observed_server_ms=w.server_ms AND NEW.observed_revision=w.revision);
END;
CREATE TRIGGER proof_crossing_u BEFORE UPDATE ON proof_crossing BEGIN SELECT RAISE(ABORT,'immutable checkpoint'); END;
CREATE TRIGGER proof_crossing_d BEFORE DELETE ON proof_crossing BEGIN SELECT RAISE(ABORT,'immutable checkpoint'); END;

-- Pin any observed transition, publication or accepted vote as a monotone
-- lower bound in the SAME transaction. No multiplier or inferred time here.
CREATE TRIGGER proof_pin_transition AFTER INSERT ON proof_crossing
BEGIN
 UPDATE xile_world_floor SET (server_ms,day_index)=(SELECT server_ms,day_index FROM xile_world_now)
 WHERE singleton=1 AND server_ms<NEW.observed_server_ms;
END;
CREATE TRIGGER proof_pin_publication AFTER INSERT ON civic_publications
BEGIN
 UPDATE xile_world_floor SET (server_ms,day_index)=(SELECT server_ms,day_index FROM xile_world_now) WHERE singleton=1;
END;
CREATE TRIGGER proof_pin_vote AFTER INSERT ON civic_ballots
BEGIN
 UPDATE xile_world_floor SET (server_ms,day_index)=(SELECT server_ms,day_index FROM xile_world_now) WHERE singleton=1;
END;

CREATE TRIGGER proof_notice_publishes AFTER INSERT ON proof_deadline
WHEN NEW.stage='notice'
BEGIN
 INSERT INTO civic_publications(election_id,published_at)
  SELECT NEW.election_id,world_iso FROM proof_instant;
END;
