-- Run in one D1 batch; bind the authorized operation key on the pause INSERT.
-- Existing historical segments remain immutable. The view keeps the legacy positive rate
-- while freezing the effective sample; the public clock reports effective rate 0.
CREATE TABLE xile_world_pause_v1(
 revision INTEGER PRIMARY KEY REFERENCES xile_world_segments(revision),
 paused_server_ms INTEGER NOT NULL CHECK(paused_server_ms BETWEEN 0 AND 253402271999999),
 paused_world_ms INTEGER NOT NULL CHECK(paused_world_ms BETWEEN 0 AND 253402271999999),
 request_key TEXT NOT NULL UNIQUE
) STRICT;

DROP VIEW xile_world_now;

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

CREATE TRIGGER xile_world_pause_verify BEFORE INSERT ON xile_world_pause_v1
WHEN NOT EXISTS(SELECT 1 FROM xile_world_now w WHERE w.paused=0 AND w.revision=NEW.revision AND w.server_ms=NEW.paused_server_ms AND w.world_ms=NEW.paused_world_ms)
BEGIN SELECT RAISE(ABORT,'Invalid world pause'); END;

CREATE TRIGGER xile_world_pause_keep_update BEFORE UPDATE ON xile_world_pause_v1 BEGIN SELECT RAISE(ABORT,'World pause is append-only'); END;

CREATE TRIGGER xile_world_pause_keep_delete BEFORE DELETE ON xile_world_pause_v1 BEGIN SELECT RAISE(ABORT,'World pause is append-only'); END;

CREATE TRIGGER xile_world_pause_hold_segment BEFORE INSERT ON xile_world_segments
WHEN EXISTS(SELECT 1 FROM xile_world_pause_v1 WHERE revision=(SELECT MAX(revision) FROM xile_world_segments))
BEGIN SELECT RAISE(ABORT,'Use the explicit clock resume operation'); END;

INSERT INTO xile_world_pause_v1(revision,paused_server_ms,paused_world_ms,request_key)
SELECT revision,server_ms,world_ms,?1 FROM xile_world_now WHERE paused=0;

UPDATE xile_world_floor SET server_ms=(SELECT server_ms FROM xile_world_now),
day_index=(SELECT day_index FROM xile_world_now)
WHERE singleton=1 AND EXISTS(SELECT 1 FROM xile_world_now WHERE paused=1);
