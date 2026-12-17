-- Operator-only monotonic rollback. Bind expected *running* revision and
-- the new verified pause request key. A no-row transition does not succeed.
-- Do not update previous holds or remove added clock segments.
INSERT INTO xile_world_pause_v1(revision,paused_server_ms,paused_world_ms,request_key)
SELECT revision,server_ms,world_ms,?2 FROM xile_world_now
WHERE revision=?1 AND paused=0;
