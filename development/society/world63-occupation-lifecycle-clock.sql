-- Operator clock and immutable request receipts for the separate synthetic
-- national lifecycle D1. Apply only with the updated dedicated lifecycle
-- schema, BEFORE either protected initializer. Never apply to XILE_DB or
-- current occupational payroll/teacher trial.
CREATE TABLE IF NOT EXISTS pop_lifecycle_clock_head(
 pilot_id TEXT PRIMARY KEY REFERENCES pop_lifecycle_meta(pilot_id),epoch TEXT NOT NULL,schedule_hash TEXT NOT NULL CHECK(length(schedule_hash)=64),
 revision INTEGER NOT NULL CHECK(revision BETWEEN 0 AND 3),clock_version INTEGER NOT NULL CHECK(clock_version BETWEEN 0 AND 3),
 world_ms INTEGER NOT NULL CHECK(world_ms>=0),motion_ms INTEGER NOT NULL CHECK(motion_ms=0),
 pending_request TEXT,
 CHECK(clock_version=revision+(pending_request IS NOT NULL))
) STRICT;
-- statement
CREATE TABLE IF NOT EXISTS pop_lifecycle_clock_requests(
 pilot_id TEXT NOT NULL REFERENCES pop_lifecycle_clock_head(pilot_id),epoch TEXT NOT NULL,request_id TEXT NOT NULL,
 expected_revision INTEGER NOT NULL CHECK(expected_revision BETWEEN 0 AND 2),clock_version INTEGER NOT NULL,
 world_ms INTEGER NOT NULL CHECK(world_ms>=0),batch_id TEXT NOT NULL,first_rev INTEGER NOT NULL,last_rev INTEGER NOT NULL CHECK(last_rev>first_rev),
 status TEXT NOT NULL CHECK(status IN ('pending','complete')),result TEXT CHECK(result IS NULL OR json_valid(result)),
 PRIMARY KEY(pilot_id,epoch,request_id),UNIQUE(pilot_id,epoch,expected_revision),UNIQUE(pilot_id,epoch,batch_id),
 CHECK(clock_version=expected_revision+1),CHECK((status='pending' AND result IS NULL) OR (status='complete' AND result IS NOT NULL))
) STRICT;
-- statement
CREATE TABLE IF NOT EXISTS pop_lifecycle_clock_assert(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN('seed','claim','complete')),
 request_id TEXT NOT NULL,revision INTEGER NOT NULL,clock_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,
 schedule_hash TEXT NOT NULL,batch_id TEXT NOT NULL,ledger_rev INTEGER NOT NULL,result TEXT NOT NULL
) STRICT;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_clock_insert BEFORE INSERT ON pop_lifecycle_clock_head BEGIN
 SELECT RAISE(ABORT,'clock-scope') WHERE NOT ((SELECT count(*) FROM pop_lifecycle_meta)=1 AND EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-pop-lifecycle-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata')));
 SELECT RAISE(ABORT,'clock-existing-or-noninitial') WHERE NEW.revision!=0 OR NEW.clock_version!=0 OR NEW.world_ms!=0 OR NEW.motion_ms!=0 OR NEW.pending_request IS NOT NULL
 OR NOT EXISTS(SELECT 1 FROM pop_lifecycle_head h JOIN pop_lifecycle_meta m ON m.pilot_id=h.pilot_id AND m.epoch=h.epoch
 WHERE h.pilot_id=NEW.pilot_id AND h.epoch=NEW.epoch AND h.revision=0 AND h.state_hash=m.seed_hash AND h.clock_version=0
 AND NOT EXISTS(SELECT 1 FROM pop_lifecycle_batches WHERE pilot_id=h.pilot_id AND epoch=h.epoch));
END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_clock_request_insert BEFORE INSERT ON pop_lifecycle_clock_requests BEGIN
 SELECT RAISE(ABORT,'clock-scope') WHERE NOT ((SELECT count(*) FROM pop_lifecycle_meta)=1 AND EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-pop-lifecycle-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata')));
 SELECT RAISE(ABORT,'clock-request-stale') WHERE NEW.status!='pending' OR NEW.result IS NOT NULL
 OR NOT EXISTS(SELECT 1 FROM pop_lifecycle_clock_head c JOIN pop_lifecycle_head h ON h.pilot_id=c.pilot_id AND h.epoch=c.epoch
 WHERE c.pilot_id=NEW.pilot_id AND c.epoch=NEW.epoch AND c.revision=NEW.expected_revision AND c.pending_request IS NULL
 AND c.clock_version+1=NEW.clock_version AND NEW.world_ms>=c.world_ms AND h.revision=NEW.first_rev
 AND NOT EXISTS(SELECT 1 FROM pop_lifecycle_batches WHERE pilot_id=h.pilot_id AND epoch=h.epoch AND status='queued'));
END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_clock_request_update BEFORE UPDATE ON pop_lifecycle_clock_requests BEGIN
 SELECT RAISE(ABORT,'clock-scope') WHERE NOT ((SELECT count(*) FROM pop_lifecycle_meta)=1 AND EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-pop-lifecycle-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata')));
 SELECT RAISE(ABORT,'clock-request-completion') WHERE NEW.pilot_id!=OLD.pilot_id OR NEW.epoch!=OLD.epoch OR NEW.request_id!=OLD.request_id
 OR NEW.expected_revision!=OLD.expected_revision OR NEW.clock_version!=OLD.clock_version OR NEW.world_ms!=OLD.world_ms
 OR NEW.batch_id!=OLD.batch_id OR NEW.first_rev!=OLD.first_rev OR NEW.last_rev!=OLD.last_rev OR OLD.status!='pending' OR NEW.status!='complete'
 OR json_extract(NEW.result,'$.requestId') IS NOT NEW.request_id OR json_extract(NEW.result,'$.batchId') IS NOT NEW.batch_id
 OR json_extract(NEW.result,'$.revision') IS NOT NEW.expected_revision+1 OR json_extract(NEW.result,'$.ledgerRevision') IS NOT NEW.last_rev
 OR NOT EXISTS(SELECT 1 FROM pop_lifecycle_clock_head c JOIN pop_lifecycle_batches b ON b.pilot_id=c.pilot_id AND b.epoch=c.epoch
 JOIN pop_lifecycle_head h ON h.pilot_id=b.pilot_id AND h.epoch=b.epoch
 WHERE c.pilot_id=NEW.pilot_id AND c.epoch=NEW.epoch AND c.pending_request=NEW.request_id AND c.revision=NEW.expected_revision
 AND b.id=NEW.batch_id AND b.status='complete' AND b.last_rev=NEW.last_rev AND b.last_hash=h.state_hash AND h.revision=NEW.last_rev);
END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_clock_update BEFORE UPDATE ON pop_lifecycle_clock_head BEGIN
 SELECT RAISE(ABORT,'clock-scope') WHERE NOT ((SELECT count(*) FROM pop_lifecycle_meta)=1 AND EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-pop-lifecycle-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata')));
 SELECT RAISE(ABORT,'clock-transition') WHERE NEW.pilot_id!=OLD.pilot_id OR NEW.epoch!=OLD.epoch OR NEW.schedule_hash!=OLD.schedule_hash
 OR NOT (
 (OLD.pending_request IS NULL AND NEW.pending_request IS NOT NULL AND NEW.revision=OLD.revision AND NEW.clock_version=OLD.clock_version+1 AND NEW.world_ms>=OLD.world_ms
 AND EXISTS(SELECT 1 FROM pop_lifecycle_clock_requests r WHERE r.pilot_id=NEW.pilot_id AND r.epoch=NEW.epoch AND r.request_id=NEW.pending_request
 AND r.status='pending' AND r.expected_revision=NEW.revision AND r.clock_version=NEW.clock_version AND r.world_ms=NEW.world_ms))
 OR (OLD.pending_request IS NOT NULL AND NEW.pending_request IS NULL AND NEW.revision=OLD.revision+1 AND NEW.clock_version=OLD.clock_version AND NEW.world_ms=OLD.world_ms
 AND EXISTS(SELECT 1 FROM pop_lifecycle_clock_requests r WHERE r.pilot_id=NEW.pilot_id AND r.epoch=NEW.epoch AND r.request_id=OLD.pending_request
 AND r.status='complete' AND r.expected_revision=OLD.revision AND r.clock_version=OLD.clock_version AND r.world_ms=OLD.world_ms)));
END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_clock_assert_finish BEFORE INSERT ON pop_lifecycle_clock_assert BEGIN
 SELECT RAISE(ABORT,'clock-scope') WHERE NOT ((SELECT count(*) FROM pop_lifecycle_meta)=1 AND EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-pop-lifecycle-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata')));
 SELECT RAISE(ABORT,'clock-head-not-committed') WHERE NOT EXISTS(
 SELECT 1 FROM pop_lifecycle_clock_head c JOIN pop_lifecycle_head h ON h.pilot_id=c.pilot_id AND h.epoch=c.epoch
 WHERE c.pilot_id=NEW.pilot_id AND c.epoch=NEW.epoch AND c.schedule_hash=NEW.schedule_hash AND c.revision=NEW.revision
 AND c.clock_version=NEW.clock_version AND c.world_ms=NEW.world_ms AND h.revision=NEW.ledger_rev
 AND ((NEW.kind='claim' AND c.pending_request=NEW.request_id) OR (NEW.kind IN('seed','complete') AND c.pending_request IS NULL)));
 SELECT RAISE(ABORT,'clock-request-not-committed') WHERE NEW.kind IN('claim','complete') AND NOT EXISTS(
 SELECT 1 FROM pop_lifecycle_clock_requests r WHERE r.pilot_id=NEW.pilot_id AND r.epoch=NEW.epoch AND r.request_id=NEW.request_id
 AND r.batch_id=NEW.batch_id AND r.clock_version=NEW.clock_version AND r.world_ms=NEW.world_ms AND
 ((NEW.kind='claim' AND r.status='pending' AND r.expected_revision=NEW.revision AND r.first_rev=NEW.ledger_rev)
 OR (NEW.kind='complete' AND r.status='complete' AND r.expected_revision+1=NEW.revision AND r.last_rev=NEW.ledger_rev AND r.result=NEW.result)));
 SELECT RAISE(IGNORE);
END;

