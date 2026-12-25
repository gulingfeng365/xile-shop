-- Fresh rebuild of the reviewed private simulation only, never a shared DB.
-- This migration contains no identity creation, existing-row deletion, or reset.
SELECT CASE WHEN EXISTS(SELECT 1 FROM isolated_bootstrap_marker WHERE singleton=1
 AND scope='simulation:qa-isolated-lake-20261225-scene')
 AND EXISTS(SELECT 1 FROM isolated_motion_identity WHERE singleton=1 AND domain='qa-isolated-lake-20261225-scene'
 AND uid='qa-isolated-lake-20261225-user' AND cid='qa-isolated-lake-20261225-life' AND generation=1)
 AND NOT EXISTS(SELECT 1 FROM world63_bus_motion) AND NOT EXISTS(SELECT 1 FROM sessions)
 THEN 1 ELSE json('REFUSE: not the approved fresh isolated lake pilot') END;
CREATE TABLE isolated_qa_shore_start(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 id TEXT NOT NULL UNIQUE CHECK(id LIKE 'qa-shore-start:%'),
 provenance TEXT NOT NULL CHECK(provenance='QA_SHORE_START_NOT_BIRTH_NOT_TRAVEL'),
 domain TEXT NOT NULL CHECK(domain='qa-isolated-lake-20261225-scene'),
 uid TEXT NOT NULL REFERENCES users(id) CHECK(uid='qa-isolated-lake-20261225-user'),
 cid TEXT NOT NULL CHECK(cid='qa-isolated-lake-20261225-life'),generation INTEGER NOT NULL CHECK(generation=1),
 epoch TEXT NOT NULL,topology TEXT NOT NULL,revision INTEGER NOT NULL,world_version INTEGER NOT NULL,
 registration TEXT NOT NULL, x INTEGER NOT NULL CHECK(x=7844340),y INTEGER NOT NULL CHECK(y=8347984),
 sample_id TEXT NOT NULL,motion_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL,sampled_wall INTEGER NOT NULL,
 committed_wall INTEGER NOT NULL CHECK(committed_wall BETWEEN sampled_wall AND sampled_wall+100)
) STRICT;
CREATE TRIGGER isolated_qa_shore_no_update BEFORE UPDATE ON isolated_qa_shore_start
 BEGIN SELECT RAISE(ABORT,'immutable shore start'); END;
CREATE TRIGGER isolated_qa_shore_no_delete BEFORE DELETE ON isolated_qa_shore_start
 BEGIN SELECT RAISE(ABORT,'immutable shore start'); END;
CREATE TRIGGER isolated_qa_shore_foot AFTER INSERT ON isolated_qa_shore_start
 BEGIN INSERT INTO world63_bus_motion(uid,cid,generation,world_epoch,topology,revision,seq,receipt,world_ms,motion_ms,x,y,lease)
 VALUES(NEW.uid,NEW.cid,NEW.generation,NEW.epoch,NEW.topology,NEW.revision,0,NEW.id,NEW.world_ms,NEW.motion_ms,NEW.x,NEW.y,NULL); END;
