-- Internal operator command only: ?1 expected revision, ?2 authenticated actor,
-- ?3 stable request ID, ?4 activate|pause|resume|restore-50|set-1.5. Read one authoritative sample.
INSERT INTO xile_world_clock_r3_control
 (revision,actor_uid,request_id,op,anchor_server_ms,anchor_world_twice,anchor_motion_ms,run_num,paused)
SELECT s.revision+1,?2,?3,?4,MAX(s.server_ms,r.real_ms),s.world_twice,s.motion_ms,
 CASE ?4 WHEN 'activate' THEN 3 WHEN 'set-1.5' THEN 3 WHEN 'restore-50' THEN 100 ELSE s.run_num END,
 CASE ?4 WHEN 'pause' THEN 1 WHEN 'resume' THEN 0 ELSE s.paused END
FROM xile_world_clock_r3_now s CROSS JOIN xile_real_instant r
WHERE s.revision=?1 AND NOT EXISTS(SELECT 1 FROM xile_world_clock_r3_control WHERE request_id=?3)
RETURNING revision,anchor_server_ms,anchor_world_twice,anchor_motion_ms,paused;
