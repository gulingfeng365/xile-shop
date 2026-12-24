-- Isolated candidate only: never install on a production/shared data binding.
-- Explicit scope is provisioned once by the isolated deployment operator.
CREATE TABLE local_motion_checkpoint_scope(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),scope TEXT NOT NULL UNIQUE
);
CREATE TRIGGER local_motion_no_rescope BEFORE UPDATE ON local_motion_checkpoint_scope
BEGIN SELECT RAISE(ABORT,'immutable-scope'); END;
CREATE TRIGGER local_motion_no_scope_delete BEFORE DELETE ON local_motion_checkpoint_scope
BEGIN SELECT RAISE(ABORT,'immutable-scope'); END;
CREATE TABLE local_motion_checkpoint(
 scope TEXT NOT NULL REFERENCES local_motion_checkpoint_scope(scope),
 sequence INTEGER NOT NULL CHECK(sequence>=0),receipt TEXT NOT NULL UNIQUE,previous TEXT,
 body TEXT NOT NULL CHECK(json_valid(body)),PRIMARY KEY(scope,sequence),
 CHECK((sequence=0 AND previous IS NULL) OR (sequence>0 AND previous IS NOT NULL))
);
CREATE TRIGGER local_motion_no_forged_chain BEFORE INSERT ON local_motion_checkpoint
WHEN NOT EXISTS(SELECT 1 FROM local_motion_checkpoint_scope WHERE scope=NEW.scope)
 OR json_extract(NEW.body,'$.sequence') IS NOT NEW.sequence
 OR json_extract(NEW.body,'$.receipt') IS NOT NEW.receipt
 OR (NEW.sequence>0 AND NOT EXISTS(SELECT 1 FROM local_motion_checkpoint WHERE scope=NEW.scope
  AND sequence=NEW.sequence-1 AND receipt=NEW.previous))
BEGIN SELECT RAISE(ABORT,'invalid-checkpoint-chain'); END;
CREATE TRIGGER local_motion_no_checkpoint_update BEFORE UPDATE ON local_motion_checkpoint
BEGIN SELECT RAISE(ABORT,'immutable-checkpoint'); END;
CREATE TRIGGER local_motion_no_checkpoint_delete BEFORE DELETE ON local_motion_checkpoint
BEGIN SELECT RAISE(ABORT,'immutable-checkpoint'); END;
