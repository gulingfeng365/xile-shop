-- Operator-only. Bind expected paused revision/server/world/key from the
-- authenticated verified clock, actor_uid from the authorized operator, and
-- a fresh stable UUID for this resume. Never expose this SQL as an HTTP route.
INSERT INTO xile_world_resume_v1 (
 expected_revision,expected_paused_server_ms,expected_paused_world_ms,expected_pause_key,resumed_server_ms,actor_uid,request_id
) VALUES (
 ?1,?2,?3,?4,MAX(?2,(SELECT server_ms FROM xile_world_floor WHERE singleton=1),
   (SELECT real_ms FROM xile_real_instant)),?5,?6
);
