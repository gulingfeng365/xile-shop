-- OPTIONAL dedicated isolated simulation database only, never formal D1.
-- Physical writes remain the existing #385 receipt and +100ms trigger.
-- This extra guard bounds a server-side walk to its authorised next edge.
CREATE TABLE isolated_continuous_walk_jobs(
 job_id TEXT PRIMARY KEY,request_id TEXT NOT NULL,
 domain TEXT NOT NULL,uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),
 epoch TEXT NOT NULL,topology TEXT NOT NULL,revision INTEGER NOT NULL,world_version INTEGER NOT NULL,
 session_hash TEXT NOT NULL,
 direction TEXT NOT NULL CHECK(direction IN ('north','east','south','west')),
 requested INTEGER NOT NULL CHECK(requested BETWEEN 1 AND 64),
 completed INTEGER NOT NULL CHECK(completed BETWEEN 0 AND requested),
 start_seq INTEGER NOT NULL,seq INTEGER NOT NULL CHECK(seq=start_seq+completed),
 receipt TEXT NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,motion_ms INTEGER NOT NULL,
 created_wall_ms INTEGER NOT NULL,deadline_wall_ms INTEGER NOT NULL CHECK(deadline_wall_ms=created_wall_ms+25000),
 due_wall_ms INTEGER NOT NULL,waits INTEGER NOT NULL CHECK(waits BETWEEN 0 AND 6),
 pending INTEGER NOT NULL CHECK(pending IN (0,1)),
 status TEXT NOT NULL CHECK(status IN ('active','awaiting-auth','paused','completed','stopped','timeout','blocked','conflict','session-ended','unavailable')),
 UNIQUE(domain,uid,cid,generation,epoch,request_id)
) STRICT;
CREATE UNIQUE INDEX isolated_walk_one_active ON isolated_continuous_walk_jobs(domain) WHERE status IN ('active','awaiting-auth','paused');

-- Same receipt statement as the existing physical position write. A late
-- D1 writer cannot move after the plan deadline even if preflight took long.
-- No ordinary single step changes when there is no active walk.
CREATE TRIGGER isolated_continuous_walk_guard BEFORE INSERT ON isolated_fast_step_receipts
 WHEN EXISTS(SELECT 1 FROM isolated_continuous_walk_jobs WHERE status IN ('active','awaiting-auth','paused'))
 BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM isolated_continuous_walk_jobs j
  WHERE j.status='active' AND j.pending=1 AND j.completed<j.requested
   AND j.uid=NEW.uid AND j.cid=NEW.cid AND j.generation=NEW.generation AND j.epoch=NEW.epoch
   AND j.topology=NEW.topology AND j.revision=NEW.revision AND j.world_version=NEW.world_version
   AND j.receipt=NEW.prior_receipt AND j.seq=NEW.prior_seq AND j.x=NEW.prior_x AND j.y=NEW.prior_y
   AND NEW.seq=j.seq+1 AND NEW.motion_ms>=j.motion_ms+340
   AND NEW.sampled_server_ms>=j.due_wall_ms AND NEW.committed_server_ms<=j.deadline_wall_ms
   AND NEW.x=j.x+CASE j.direction WHEN 'east' THEN 12 WHEN 'west' THEN -12 ELSE 0 END
   AND NEW.y=j.y+CASE j.direction WHEN 'south' THEN 12 WHEN 'north' THEN -12 ELSE 0 END
 ) THEN RAISE(ABORT,'isolated-continuous-walk-fence') END;
 END;
-- Atomic together with the existing isolated_fast_step_publish trigger:
-- crash before commit moves neither cursor; crash afterward leaves both
-- advanced exactly once. No replay/guess is required on owner restart.
CREATE TRIGGER isolated_continuous_walk_publish AFTER INSERT ON isolated_fast_step_receipts
 BEGIN
 UPDATE isolated_continuous_walk_jobs SET receipt=NEW.receipt,seq=NEW.seq,x=NEW.x,y=NEW.y,
 motion_ms=NEW.motion_ms,completed=completed+1,pending=0,waits=0,
 due_wall_ms=NEW.sampled_server_ms+340,
 status=CASE WHEN completed+1=requested THEN 'completed' ELSE 'active' END
 WHERE status='active' AND pending=1 AND uid=NEW.uid AND cid=NEW.cid AND generation=NEW.generation
 AND epoch=NEW.epoch AND topology=NEW.topology AND revision=NEW.revision AND world_version=NEW.world_version
 AND receipt=NEW.prior_receipt AND seq=NEW.prior_seq;
 END;
