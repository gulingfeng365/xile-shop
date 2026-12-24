-- Isolated SIM D1 only; apply only with explicit wait rollout.
-- The physical receipt, same-foot alignment and actual waiting intent are
-- committed atomically. No seat, fare or public data is created.
CREATE TABLE isolated_independent_wait_receipts(
 receipt TEXT PRIMARY KEY,uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,
 epoch TEXT NOT NULL,topology TEXT NOT NULL,revision INTEGER NOT NULL,world_version INTEGER NOT NULL,
 prior_receipt TEXT NOT NULL UNIQUE,prior_seq INTEGER NOT NULL,seq INTEGER NOT NULL CHECK(seq=prior_seq+1),
 prior_x INTEGER NOT NULL,prior_y INTEGER NOT NULL,route TEXT NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,
 motion_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL,sample_id TEXT NOT NULL UNIQUE,
 sampled_server_ms INTEGER NOT NULL,committed_server_ms INTEGER NOT NULL,
 CHECK(committed_server_ms>=sampled_server_ms AND committed_server_ms<=sampled_server_ms+100)
) STRICT;
CREATE TRIGGER isolated_independent_wait_publish AFTER INSERT ON isolated_independent_wait_receipts BEGIN
 INSERT INTO world63_bus_wait(prior,receipt,route,x,y,motion_ms,world_ms)
 SELECT NEW.prior_receipt,NEW.receipt,NEW.route,NEW.x,NEW.y,NEW.motion_ms,NEW.world_ms
 FROM world63_bus_motion m
 WHERE m.uid=NEW.uid AND m.cid=NEW.cid AND m.generation=NEW.generation AND m.world_epoch=NEW.epoch
 AND m.topology=NEW.topology AND m.revision=NEW.revision AND m.receipt=NEW.prior_receipt
 AND m.seq=NEW.prior_seq AND m.x=NEW.prior_x AND m.y=NEW.prior_y AND m.lease IS NULL
 AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=NEW.world_version);
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'isolated-wait-race') END;
END;
