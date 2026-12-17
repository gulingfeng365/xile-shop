-- Install all statements in one operator D1 transaction/batch. No data are
-- changed until a separately authorized resume is inserted by the operator.
CREATE TABLE xile_world_resume_v1(
 expected_revision INTEGER PRIMARY KEY REFERENCES xile_world_pause_v1(revision),
 expected_paused_server_ms INTEGER NOT NULL CHECK(expected_paused_server_ms BETWEEN 0 AND 253402271999999),
 expected_paused_world_ms INTEGER NOT NULL CHECK(expected_paused_world_ms BETWEEN 0 AND 253402271999999),
 expected_pause_key TEXT NOT NULL CHECK(length(expected_pause_key)>0),
 resumed_server_ms INTEGER NOT NULL CHECK(resumed_server_ms BETWEEN 0 AND 253402271999999),
 actor_uid TEXT NOT NULL CHECK(length(actor_uid)>0),
 request_id TEXT NOT NULL UNIQUE CHECK(length(request_id)=36
   AND substr(request_id,9,1)='-' AND substr(request_id,14,1)='-'
   AND substr(request_id,19,1)='-' AND substr(request_id,24,1)='-'
   AND length(replace(request_id,'-',''))=32
   AND replace(request_id,'-','') NOT GLOB '*[^0-9a-f]*')
) STRICT;
CREATE TRIGGER xile_world_resume_keep_update BEFORE UPDATE ON xile_world_resume_v1
BEGIN SELECT RAISE(ABORT,'World resume is append-only'); END;
CREATE TRIGGER xile_world_resume_keep_delete BEFORE DELETE ON xile_world_resume_v1
BEGIN SELECT RAISE(ABORT,'World resume is append-only'); END;
CREATE TRIGGER xile_world_resume_verify BEFORE INSERT ON xile_world_resume_v1
WHEN NOT EXISTS(
 SELECT 1 FROM xile_world_now w
 JOIN xile_world_pause_v1 p ON p.revision=w.revision
 WHERE w.paused=1 AND w.revision=NEW.expected_revision AND w.rate=50
  AND w.server_ms=NEW.expected_paused_server_ms AND p.paused_server_ms=NEW.expected_paused_server_ms
  AND w.world_ms=NEW.expected_paused_world_ms AND p.paused_world_ms=NEW.expected_paused_world_ms
  AND p.request_key=NEW.expected_pause_key
  AND NEW.resumed_server_ms=MAX(w.server_ms,w.floor_server_ms,(SELECT real_ms FROM xile_real_instant))
  AND NOT EXISTS(SELECT 1 FROM xile_world_resume_v1 r
    WHERE r.expected_revision=NEW.expected_revision OR r.request_id=NEW.request_id)
  AND NOT EXISTS(SELECT 1 FROM xile_world_segments s WHERE s.request_id=NEW.request_id)
)
BEGIN SELECT RAISE(ABORT,'Invalid or stale world resume'); END;
CREATE TRIGGER xile_world_resume_append AFTER INSERT ON xile_world_resume_v1
BEGIN
 INSERT INTO xile_world_segments(revision,anchor_server_ms,anchor_world_ms,rate,actor_uid,request_id)
 VALUES(NEW.expected_revision+1,NEW.resumed_server_ms,NEW.expected_paused_world_ms,50,NEW.actor_uid,NEW.request_id);
END;

-- Put the new enforced check in place before retiring either old trigger.
-- Even if installation is interrupted between statements, resume remains
-- blocked by the old hold trigger or protected by the new exact check.
CREATE TRIGGER xile_world_check_append_resume_v1
BEFORE INSERT ON xile_world_segments
WHEN EXISTS(SELECT 1 FROM xile_world_segments)
BEGIN
 SELECT CASE WHEN NOT EXISTS (
  SELECT 1 FROM xile_world_segments p CROSS JOIN xile_world_floor f
  LEFT JOIN xile_world_pause_v1 hold ON hold.revision=p.revision
  WHERE f.singleton=1 AND p.revision=(SELECT MAX(revision) FROM xile_world_segments)
   AND NEW.revision=p.revision+1
   AND NOT EXISTS(SELECT 1 FROM xile_world_segments WHERE request_id=NEW.request_id)
   AND (
    (hold.revision IS NULL
     AND NEW.anchor_server_ms=MAX(f.server_ms,p.anchor_server_ms,(SELECT real_ms FROM xile_real_instant))
     AND NEW.anchor_world_ms=p.anchor_world_ms+(NEW.anchor_server_ms-p.anchor_server_ms)*p.rate)
    OR
    (hold.revision IS NOT NULL
     AND NEW.anchor_server_ms=MAX(hold.paused_server_ms,f.server_ms,p.anchor_server_ms,(SELECT real_ms FROM xile_real_instant))
     AND NEW.rate=50 AND NEW.anchor_world_ms=hold.paused_world_ms AND EXISTS(
     SELECT 1 FROM xile_world_resume_v1 r
     WHERE r.expected_revision=p.revision AND r.resumed_server_ms=NEW.anchor_server_ms
      AND r.expected_paused_server_ms=hold.paused_server_ms AND r.expected_paused_world_ms=hold.paused_world_ms
      AND r.expected_pause_key=hold.request_key AND r.actor_uid=NEW.actor_uid AND r.request_id=NEW.request_id
    ))
   )
 ) THEN RAISE(ABORT,'Invalid world segment') END;
END;

DROP TRIGGER xile_world_check_append;
DROP TRIGGER xile_world_pause_hold_segment;
