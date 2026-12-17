-- Isolated producer candidate. Activate only from the existing authenticated
-- world-clock operator; there is intentionally no new write endpoint here.
CREATE TABLE xile_world_clock_r3_control (
 revision INTEGER PRIMARY KEY,
 actor_uid TEXT NOT NULL CHECK(length(actor_uid)>0),
 request_id TEXT NOT NULL UNIQUE CHECK(length(request_id)>0),
 op TEXT NOT NULL CHECK(op IN ('activate','pause','resume','restore-50','set-1.5')),
 anchor_server_ms INTEGER NOT NULL CHECK(anchor_server_ms>=0),
 anchor_world_twice INTEGER NOT NULL CHECK(anchor_world_twice BETWEEN 0 AND 506804543999998),
 anchor_motion_ms INTEGER NOT NULL CHECK(anchor_motion_ms>=0),
 run_num INTEGER NOT NULL CHECK(run_num IN(3,100)),
 paused INTEGER NOT NULL CHECK(paused IN (0,1)),
 CHECK((op='pause' AND paused=1) OR (op='resume' AND paused=0) OR op IN('activate','restore-50','set-1.5'))
) STRICT;
CREATE TABLE xile_world_clock_r3_floor (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 server_ms INTEGER NOT NULL CHECK(server_ms>=0),
 day_index INTEGER NOT NULL CHECK(day_index>=0)
) STRICT;
CREATE VIEW xile_world_clock_r3_now AS
WITH head AS (SELECT * FROM xile_world_clock_r3_control ORDER BY revision DESC LIMIT 1),
 sample AS (
 SELECT h.*,CASE h.paused WHEN 1 THEN h.anchor_server_ms ELSE MAX(h.anchor_server_ms,COALESCE(f.server_ms,0),r.real_ms) END AS server_ms,
 COALESCE(f.day_index,0) AS floor_day_index
 FROM head h CROSS JOIN xile_real_instant r LEFT JOIN xile_world_clock_r3_floor f ON f.singleton=1
), rational AS (
 SELECT revision,paused,server_ms,anchor_server_ms,run_num,floor_day_index,
  anchor_world_twice+(server_ms-anchor_server_ms)*run_num AS world_twice,
  anchor_motion_ms+(server_ms-anchor_server_ms) AS motion_ms
 FROM sample
)
SELECT 1 AS rational,revision,paused,server_ms,world_twice,world_twice/2 AS world_ms,motion_ms,
  CASE paused WHEN 1 THEN 0 ELSE run_num END AS rate_num,
  2 AS rate_den,anchor_server_ms,run_num,
 (world_twice/2+28800000)/86400000 AS day_index,floor_day_index
FROM rational WHERE world_twice BETWEEN 0 AND 506804543999998
UNION ALL
SELECT 0,revision,paused,server_ms,world_ms*2,world_ms,world_ms/50,
 CASE paused WHEN 1 THEN 0 ELSE rate END,1,anchor_server_ms,rate*2,day_index,floor_day_index
FROM xile_world_now WHERE NOT EXISTS(SELECT 1 FROM head);

CREATE TRIGGER xile_world_clock_r3_guard BEFORE INSERT ON xile_world_clock_r3_control
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM xile_world_clock_r3_now s CROSS JOIN xile_real_instant r
  WHERE NEW.revision=s.revision+1 AND NEW.anchor_server_ms=MAX(s.server_ms,r.real_ms)
   AND NEW.anchor_world_twice=s.world_twice AND NEW.anchor_motion_ms=s.motion_ms AND
   (
    (s.rational=0 AND NEW.op='activate' AND NEW.paused=s.paused AND NEW.run_num=3
      AND (s.paused=1 OR (s.rate_num=50 AND s.rate_den=1))) OR
    (s.rational=1 AND s.paused=0 AND NEW.op='pause' AND NEW.paused=1 AND NEW.run_num=s.run_num) OR
    (s.rational=1 AND s.paused=1 AND NEW.op='resume' AND NEW.paused=0 AND NEW.run_num=s.run_num) OR
    (s.rational=1 AND NEW.paused=s.paused AND s.run_num=3 AND NEW.op='restore-50' AND NEW.run_num=100) OR
    (s.rational=1 AND NEW.paused=s.paused AND s.run_num=100 AND NEW.op='set-1.5' AND NEW.run_num=3)
   )
 ) THEN RAISE(ABORT,'Stale or invalid clock transition') END;
END;
CREATE TRIGGER xile_world_clock_r3_keep_floor AFTER INSERT ON xile_world_clock_r3_control
BEGIN
 INSERT INTO xile_world_clock_r3_floor VALUES(1,NEW.anchor_server_ms,(NEW.anchor_world_twice/2+28800000)/86400000)
 ON CONFLICT(singleton) DO UPDATE SET server_ms=excluded.server_ms,day_index=excluded.day_index;
END;
CREATE TRIGGER xile_world_clock_r3_guard_floor BEFORE UPDATE ON xile_world_clock_r3_floor
WHEN NEW.server_ms<OLD.server_ms OR NEW.day_index<OLD.day_index OR
 NOT EXISTS(SELECT 1 FROM xile_world_clock_r3_control p
  WHERE p.revision=(SELECT MAX(revision) FROM xile_world_clock_r3_control)
  AND NEW.server_ms>=p.anchor_server_ms AND (p.paused=0 OR NEW.server_ms=p.anchor_server_ms)
  AND NEW.day_index=((p.anchor_world_twice+(NEW.server_ms-p.anchor_server_ms)*p.run_num)/2+28800000)/86400000)
BEGIN SELECT RAISE(ABORT,'Invalid world date'); END;
CREATE TRIGGER xile_world_clock_r3_no_floor_delete BEFORE DELETE ON xile_world_clock_r3_floor
BEGIN SELECT RAISE(ABORT,'World date must be retained'); END;
CREATE TRIGGER xile_world_clock_r3_no_update BEFORE UPDATE ON xile_world_clock_r3_control
BEGIN SELECT RAISE(ABORT,'World clock transitions append only'); END;
CREATE TRIGGER xile_world_clock_r3_no_delete BEFORE DELETE ON xile_world_clock_r3_control
BEGIN SELECT RAISE(ABORT,'World clock transitions append only'); END;

-- Once an operator activates the shared rational clock, the old tools may no
-- longer generate competing administrative segments or pauses. No old row is
-- rewritten; application readers must switch together to the official producer.
CREATE TRIGGER xile_world_clock_r3_fence_legacy_segment BEFORE INSERT ON xile_world_segments
WHEN EXISTS(SELECT 1 FROM xile_world_clock_r3_control)
BEGIN SELECT RAISE(ABORT,'Use the active world clock control'); END;
CREATE TRIGGER xile_world_clock_r3_fence_legacy_pause BEFORE INSERT ON xile_world_pause_v1
WHEN EXISTS(SELECT 1 FROM xile_world_clock_r3_control)
BEGIN SELECT RAISE(ABORT,'Use the active world clock control'); END;
