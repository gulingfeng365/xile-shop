-- Dedicated isolated simulation DB ONLY. Explicit separate opt-in migration.
-- Each admitted physical hop is a single SQLite statement. The trigger
-- publishes the foot cursor and refuses an expired or already moved receipt.
CREATE TABLE isolated_fast_step_receipts(
 receipt TEXT PRIMARY KEY, uid TEXT NOT NULL, cid TEXT NOT NULL, generation INTEGER NOT NULL,
 epoch TEXT NOT NULL, topology TEXT NOT NULL, revision INTEGER NOT NULL,
 world_version INTEGER NOT NULL, prior_receipt TEXT NOT NULL UNIQUE,
 prior_seq INTEGER NOT NULL, seq INTEGER NOT NULL CHECK(seq=prior_seq+1),
 prior_x INTEGER NOT NULL, prior_y INTEGER NOT NULL, x INTEGER NOT NULL,y INTEGER NOT NULL,
 motion_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL,sampled_server_ms INTEGER NOT NULL,
 committed_server_ms INTEGER NOT NULL,
 CHECK(committed_server_ms>=sampled_server_ms-2 AND committed_server_ms<=sampled_server_ms+100)
) STRICT;
CREATE TRIGGER isolated_fast_step_publish AFTER INSERT ON isolated_fast_step_receipts BEGIN
 UPDATE world63_bus_motion SET receipt=NEW.receipt,seq=NEW.seq,x=NEW.x,y=NEW.y,
   motion_ms=NEW.motion_ms,world_ms=NEW.world_ms
 WHERE uid=NEW.uid AND cid=NEW.cid AND generation=NEW.generation AND world_epoch=NEW.epoch
  AND topology=NEW.topology AND revision=NEW.revision AND receipt=NEW.prior_receipt AND seq=NEW.prior_seq
  AND x=NEW.prior_x AND y=NEW.prior_y AND lease IS NULL
  AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=NEW.world_version);
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'isolated-step-race') END;
END;
