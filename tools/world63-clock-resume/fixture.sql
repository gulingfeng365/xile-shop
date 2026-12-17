CREATE TABLE xile_world_segments (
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
CREATE VIEW xile_real_instant AS
SELECT CAST(strftime('%s','now') AS INTEGER)*1000
        + CAST(substr(strftime('%f','now'),4,3) AS INTEGER) AS real_ms;
CREATE TABLE xile_world_floor (
  singleton INTEGER PRIMARY KEY CHECK (singleton=1),
  server_ms INTEGER NOT NULL CHECK (typeof(server_ms)='integer' AND server_ms BETWEEN 0 AND 253402271999999),
  day_index INTEGER NOT NULL CHECK (typeof(day_index)='integer' AND day_index>=0)
);
CREATE TABLE xile_world_pause_v1(
 revision INTEGER PRIMARY KEY REFERENCES xile_world_segments(revision),
 paused_server_ms INTEGER NOT NULL CHECK(paused_server_ms BETWEEN 0 AND 253402271999999),
 paused_world_ms INTEGER NOT NULL CHECK(paused_world_ms BETWEEN 0 AND 253402271999999),
 request_key TEXT NOT NULL UNIQUE
) STRICT;
CREATE VIEW xile_world_now AS
WITH head AS (
  SELECT revision,anchor_server_ms,anchor_world_ms,rate
  FROM xile_world_segments ORDER BY revision DESC LIMIT 1
), instant AS (
  SELECT h.*,COALESCE(p.paused_server_ms,MAX(h.anchor_server_ms,f.server_ms,r.real_ms)) AS server_ms,
    CASE WHEN p.revision IS NULL THEN 0 ELSE 1 END AS paused,
    f.day_index AS floor_day_index, f.server_ms AS floor_server_ms
  FROM head h CROSS JOIN xile_world_floor f CROSS JOIN xile_real_instant r
  LEFT JOIN xile_world_pause_v1 p ON p.revision=h.revision
  WHERE f.singleton=1
), clock AS (
  SELECT *,anchor_world_ms+(server_ms-anchor_server_ms)*rate AS world_ms FROM instant
), calendar AS (
  SELECT *,(world_ms+28800000)/86400000 AS day_index FROM clock
)
SELECT *, (day_index+3)/7 AS week_index FROM calendar
WHERE world_ms BETWEEN 0 AND 253402271999999;
INSERT INTO xile_world_floor (singleton,server_ms,day_index) VALUES (1,1797289604017,20862);
INSERT INTO xile_world_segments (revision,anchor_server_ms,anchor_world_ms,rate,actor_uid,request_id) VALUES (1,1797183682592,1797183682592,50,NULL,'origin:50x');
INSERT INTO xile_world_pause_v1 (revision,paused_server_ms,paused_world_ms,request_key) VALUES (1,1797289604017,1802479753842,'fixture-pause-r1');
CREATE TRIGGER xile_world_check_append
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
CREATE TRIGGER xile_world_record_floor
AFTER INSERT ON xile_world_segments
BEGIN
  UPDATE xile_world_floor SET server_ms=NEW.anchor_server_ms,
    day_index=(NEW.anchor_world_ms+28800000)/86400000 WHERE singleton=1;
END;
CREATE TRIGGER xile_world_guard_floor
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
CREATE TRIGGER xile_world_keep_floor
BEFORE DELETE ON xile_world_floor
BEGIN
  SELECT RAISE(ABORT,'World date must be retained');
END;
CREATE TRIGGER xile_world_no_edit
BEFORE UPDATE ON xile_world_segments
BEGIN
  SELECT RAISE(ABORT,'World segments are append-only');
END;
CREATE TRIGGER xile_world_no_delete
BEFORE DELETE ON xile_world_segments
BEGIN
  SELECT RAISE(ABORT,'World segments are append-only');
END;
CREATE TRIGGER xile_world_pause_verify BEFORE INSERT ON xile_world_pause_v1
WHEN NOT EXISTS(SELECT 1 FROM xile_world_now w WHERE w.paused=0 AND w.revision=NEW.revision AND w.server_ms=NEW.paused_server_ms AND w.world_ms=NEW.paused_world_ms)
BEGIN SELECT RAISE(ABORT,'Invalid world pause'); END;
CREATE TRIGGER xile_world_pause_keep_update BEFORE UPDATE ON xile_world_pause_v1 BEGIN SELECT RAISE(ABORT,'World pause is append-only'); END;
CREATE TRIGGER xile_world_pause_keep_delete BEFORE DELETE ON xile_world_pause_v1 BEGIN SELECT RAISE(ABORT,'World pause is append-only'); END;
CREATE TRIGGER xile_world_pause_hold_segment BEFORE INSERT ON xile_world_segments
WHEN EXISTS(SELECT 1 FROM xile_world_pause_v1 WHERE revision=(SELECT MAX(revision) FROM xile_world_segments))
BEGIN SELECT RAISE(ABORT,'Use the explicit clock resume operation'); END;
