-- Xile V31 | 50× authority. Additive: no user, session, ledger or inventory updates.
-- Install at cutover. UTC Unix integer milliseconds; UTC+08:00 is a calendar rule.
-- Reapplying this migration cannot reset the epoch or erase a rate change.
CREATE TABLE IF NOT EXISTS xile_world_segments (
  revision INTEGER PRIMARY KEY CHECK (revision BETWEEN 1 AND 2147483647),
  anchor_server_ms INTEGER NOT NULL CHECK (
    typeof(anchor_server_ms)='integer' AND anchor_server_ms BETWEEN 0 AND 253402271999999),
  anchor_world_ms INTEGER NOT NULL CHECK (
    typeof(anchor_world_ms)='integer' AND anchor_world_ms BETWEEN 0 AND 253402271999999),
  rate INTEGER NOT NULL CHECK (typeof(rate)='integer' AND rate BETWEEN 1 AND 1000),
  actor_uid TEXT,
  request_id TEXT NOT NULL UNIQUE,
  CHECK ((revision=1 AND request_id='origin:50x' AND actor_uid IS NULL
          AND anchor_world_ms=anchor_server_ms AND rate=50)
      OR (revision>1 AND actor_uid IS NOT NULL AND length(actor_uid)>0 AND length(request_id)=36))
);

-- SQLite uses one value for all 'now' calls within a step.
CREATE VIEW IF NOT EXISTS xile_real_instant AS
SELECT CAST(strftime('%s','now') AS INTEGER)*1000
        + CAST(substr(strftime('%f','now'),4,3) AS INTEGER) AS real_ms;

INSERT INTO xile_world_segments
  (revision,anchor_server_ms,anchor_world_ms,rate,actor_uid,request_id)
SELECT 1,real_ms,real_ms,50,NULL,'origin:50x' FROM xile_real_instant
WHERE NOT EXISTS (SELECT 1 FROM xile_world_segments);

-- Committed lower bound: on guarded server writes, on rate changes and first observation of a new
-- local date. Ordinary same-day GETs do not consume a row write per player.
CREATE TABLE IF NOT EXISTS xile_world_floor (
  singleton INTEGER PRIMARY KEY CHECK (singleton=1),
  server_ms INTEGER NOT NULL CHECK (typeof(server_ms)='integer' AND server_ms BETWEEN 0 AND 253402271999999),
  day_index INTEGER NOT NULL CHECK (typeof(day_index)='integer' AND day_index>=0)
);
INSERT INTO xile_world_floor(singleton,server_ms,day_index)
SELECT 1,anchor_server_ms,(anchor_world_ms+28800000)/86400000
FROM xile_world_segments WHERE NOT EXISTS(SELECT 1 FROM xile_world_floor)
ORDER BY revision DESC LIMIT 1;

CREATE VIEW IF NOT EXISTS xile_world_now AS
WITH head AS (
  SELECT revision,anchor_server_ms,anchor_world_ms,rate
  FROM xile_world_segments ORDER BY revision DESC LIMIT 1
), instant AS (
  SELECT h.*,MAX(h.anchor_server_ms,f.server_ms,r.real_ms) AS server_ms,
    f.day_index AS floor_day_index, f.server_ms AS floor_server_ms
  FROM head h CROSS JOIN xile_world_floor f CROSS JOIN xile_real_instant r
  WHERE f.singleton=1
), clock AS (
  SELECT *,anchor_world_ms+(server_ms-anchor_server_ms)*rate AS world_ms FROM instant
), calendar AS (
  SELECT *,(world_ms+28800000)/86400000 AS day_index FROM clock
)
SELECT *, (day_index+3)/7 AS week_index FROM calendar
WHERE world_ms BETWEEN 0 AND 253402271999999;

CREATE TRIGGER IF NOT EXISTS xile_world_check_append
BEFORE INSERT ON xile_world_segments
WHEN EXISTS (SELECT 1 FROM xile_world_segments)
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM xile_world_segments p CROSS JOIN xile_world_floor f
    WHERE p.revision=(SELECT MAX(revision) FROM xile_world_segments)
      AND NEW.revision=p.revision+1
      AND NEW.anchor_server_ms=MAX(f.server_ms,p.anchor_server_ms,(SELECT real_ms FROM xile_real_instant))
      AND NEW.anchor_world_ms=p.anchor_world_ms+(NEW.anchor_server_ms-p.anchor_server_ms)*p.rate
      AND NOT EXISTS (SELECT 1 FROM xile_world_segments WHERE request_id=NEW.request_id)
  ) THEN RAISE(ABORT,'Invalid world segment') END;
END;

CREATE TRIGGER IF NOT EXISTS xile_world_record_floor
AFTER INSERT ON xile_world_segments
BEGIN
  UPDATE xile_world_floor SET server_ms=NEW.anchor_server_ms,
    day_index=(NEW.anchor_world_ms+28800000)/86400000 WHERE singleton=1;
END;
CREATE TRIGGER IF NOT EXISTS xile_world_guard_floor
BEFORE UPDATE ON xile_world_floor
WHEN NEW.server_ms<OLD.server_ms OR NEW.day_index<OLD.day_index OR
  NOT EXISTS (
    SELECT 1 FROM xile_world_segments
    WHERE revision=(SELECT MAX(revision) FROM xile_world_segments)
      AND NEW.server_ms>=anchor_server_ms
      AND NEW.day_index=(anchor_world_ms+(NEW.server_ms-anchor_server_ms)*rate+28800000)/86400000
  )
BEGIN
  SELECT RAISE(ABORT,'Invalid world date');
END;
CREATE TRIGGER IF NOT EXISTS xile_world_keep_floor
BEFORE DELETE ON xile_world_floor
BEGIN
  SELECT RAISE(ABORT,'World date must be retained');
END;
CREATE TRIGGER IF NOT EXISTS xile_world_no_edit
BEFORE UPDATE ON xile_world_segments
BEGIN
  SELECT RAISE(ABORT,'World segments are append-only');
END;
CREATE TRIGGER IF NOT EXISTS xile_world_no_delete
BEFORE DELETE ON xile_world_segments
BEGIN
  SELECT RAISE(ABORT,'World segments are append-only');
END;
