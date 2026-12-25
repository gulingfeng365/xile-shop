-- Dedicated isolated synthetic population D1 only; never a formal migration.
-- Split by '-- statement' lines to preserve native prepared trigger bodies.
CREATE TABLE IF NOT EXISTS pop_lifecycle_meta(
 pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL CHECK(mode='isolated-pop-lifecycle-v1'),seed_hash TEXT NOT NULL CHECK(length(seed_hash)=64)
) STRICT;
-- statement
CREATE TABLE IF NOT EXISTS pop_lifecycle_head(
 pilot_id TEXT PRIMARY KEY REFERENCES pop_lifecycle_meta(pilot_id),epoch TEXT NOT NULL,revision INTEGER NOT NULL CHECK(revision>=0),
 body TEXT NOT NULL CHECK(json_valid(body) AND length(body)<=1500000),state_hash TEXT NOT NULL CHECK(length(state_hash)=64),
 clock_version INTEGER NOT NULL CHECK(clock_version>=0),world_ms INTEGER NOT NULL CHECK(world_ms>=0),motion_ms INTEGER NOT NULL CHECK(motion_ms>=0)
) STRICT;
-- statement
CREATE TABLE IF NOT EXISTS pop_lifecycle_batches(
 pilot_id TEXT NOT NULL REFERENCES pop_lifecycle_head(pilot_id),epoch TEXT NOT NULL,id TEXT NOT NULL,
 definition TEXT NOT NULL CHECK(json_valid(definition) AND length(definition)<=192000),clock TEXT NOT NULL CHECK(json_valid(clock)),
 plan TEXT NOT NULL CHECK(json_valid(plan) AND length(plan)<=750000),cursor INTEGER NOT NULL CHECK(cursor>=0),
 steps INTEGER NOT NULL CHECK(steps BETWEEN 1 AND 32),first_rev INTEGER NOT NULL,last_rev INTEGER NOT NULL,
 first_hash TEXT NOT NULL,last_hash TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('queued','complete')),summary TEXT CHECK(summary IS NULL OR json_valid(summary)),
 PRIMARY KEY(pilot_id,epoch,id),CHECK(cursor<=steps),CHECK(last_rev=first_rev+steps),
 CHECK((status='complete' AND cursor=steps AND summary IS NOT NULL) OR (status='queued' AND cursor<steps AND summary IS NULL))
) STRICT;
-- statement
CREATE UNIQUE INDEX IF NOT EXISTS pop_lifecycle_one_pending ON pop_lifecycle_batches(pilot_id,epoch) WHERE status='queued';
-- statement
CREATE TABLE IF NOT EXISTS pop_lifecycle_events(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,batch_id TEXT NOT NULL,idx INTEGER NOT NULL,event_id TEXT NOT NULL,
 expected_rev INTEGER NOT NULL,before_hash TEXT NOT NULL,after_hash TEXT NOT NULL,result TEXT NOT NULL CHECK(json_valid(result)),
 PRIMARY KEY(pilot_id,epoch,batch_id,idx),UNIQUE(pilot_id,epoch,event_id),
 FOREIGN KEY(pilot_id,epoch,batch_id) REFERENCES pop_lifecycle_batches(pilot_id,epoch,id)
) STRICT;
-- statement
CREATE TABLE IF NOT EXISTS pop_lifecycle_sources(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,ref TEXT NOT NULL,event_id TEXT NOT NULL,
 PRIMARY KEY(pilot_id,epoch,ref),FOREIGN KEY(pilot_id,epoch,event_id) REFERENCES pop_lifecycle_events(pilot_id,epoch,event_id)
) STRICT;
-- statement
CREATE TABLE IF NOT EXISTS pop_lifecycle_assert(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('seed','enqueue','event')),
 batch_id TEXT NOT NULL,idx INTEGER NOT NULL,revision INTEGER NOT NULL,state_hash TEXT NOT NULL,state_body TEXT NOT NULL,
 clock_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,motion_ms INTEGER NOT NULL,
 event_id TEXT NOT NULL,result TEXT NOT NULL,refs TEXT NOT NULL
) STRICT;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_meta_guard BEFORE INSERT ON pop_lifecycle_meta BEGIN
 SELECT RAISE(ABORT,'lifecycle-existing-or-mixed') WHERE (SELECT count(*) FROM pop_lifecycle_meta)!=0 OR NOT NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata'));
END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_head_insert_scope BEFORE INSERT ON pop_lifecycle_head BEGIN
 SELECT RAISE(ABORT,'lifecycle-scope') WHERE NOT ((SELECT count(*) FROM pop_lifecycle_meta)=1 AND EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-pop-lifecycle-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata')));
 END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_head_update_scope BEFORE UPDATE ON pop_lifecycle_head BEGIN
 SELECT RAISE(ABORT,'lifecycle-scope') WHERE NOT ((SELECT count(*) FROM pop_lifecycle_meta)=1 AND EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-pop-lifecycle-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata')));
 END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_batches_insert_scope BEFORE INSERT ON pop_lifecycle_batches BEGIN
 SELECT RAISE(ABORT,'lifecycle-scope') WHERE NOT ((SELECT count(*) FROM pop_lifecycle_meta)=1 AND EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-pop-lifecycle-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata')));
 END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_batches_update_scope BEFORE UPDATE ON pop_lifecycle_batches BEGIN
 SELECT RAISE(ABORT,'lifecycle-scope') WHERE NOT ((SELECT count(*) FROM pop_lifecycle_meta)=1 AND EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-pop-lifecycle-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata')));
 END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_events_insert_scope BEFORE INSERT ON pop_lifecycle_events BEGIN
 SELECT RAISE(ABORT,'lifecycle-scope') WHERE NOT ((SELECT count(*) FROM pop_lifecycle_meta)=1 AND EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-pop-lifecycle-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata')));
 END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_sources_insert_scope BEFORE INSERT ON pop_lifecycle_sources BEGIN
 SELECT RAISE(ABORT,'lifecycle-scope') WHERE NOT ((SELECT count(*) FROM pop_lifecycle_meta)=1 AND EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-pop-lifecycle-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata')));
 END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_head_insert BEFORE INSERT ON pop_lifecycle_head BEGIN
 SELECT RAISE(ABORT,'lifecycle-invalid-seed') WHERE NEW.revision IS NOT json_extract(NEW.body,'$.revision') OR NEW.epoch IS NOT json_extract(NEW.body,'$.epoch')
 OR json_extract(NEW.body,'$.formal') IS NOT 0 OR json_extract(NEW.body,'$.synthetic') IS NOT 1
 OR NOT EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE pilot_id=NEW.pilot_id AND seed_hash=NEW.state_hash);
END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_head_update BEFORE UPDATE ON pop_lifecycle_head BEGIN
 SELECT RAISE(ABORT,'lifecycle-clock') WHERE OLD.pilot_id!=NEW.pilot_id OR OLD.epoch!=NEW.epoch OR NEW.clock_version<OLD.clock_version OR NEW.world_ms<OLD.world_ms OR NEW.motion_ms<OLD.motion_ms
 OR (NEW.clock_version=OLD.clock_version AND (NEW.world_ms!=OLD.world_ms OR NEW.motion_ms!=OLD.motion_ms));
 SELECT RAISE(ABORT,'lifecycle-state') WHERE
 (NEW.revision=OLD.revision AND (NEW.body!=OLD.body OR NEW.state_hash!=OLD.state_hash)) OR NEW.revision NOT IN(OLD.revision,OLD.revision+1)
 OR (NEW.revision=OLD.revision+1 AND (
 NEW.revision IS NOT json_extract(NEW.body,'$.revision') OR NEW.epoch IS NOT json_extract(NEW.body,'$.epoch')
 OR json_extract(NEW.body,'$.formal') IS NOT 0 OR json_extract(NEW.body,'$.synthetic') IS NOT 1
 OR NOT EXISTS(SELECT 1 FROM pop_lifecycle_events e JOIN pop_lifecycle_batches b ON b.pilot_id=e.pilot_id AND b.epoch=e.epoch AND b.id=e.batch_id
 WHERE e.pilot_id=NEW.pilot_id AND e.epoch=NEW.epoch AND e.idx=b.cursor AND b.status='queued'
 AND e.expected_rev=OLD.revision AND e.before_hash=OLD.state_hash AND e.after_hash=NEW.state_hash)));
END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_batch_insert BEFORE INSERT ON pop_lifecycle_batches BEGIN
 SELECT RAISE(ABORT,'lifecycle-batch-stale') WHERE NEW.cursor!=0 OR NEW.status!='queued' OR json_array_length(NEW.plan)!=NEW.steps
 OR NOT EXISTS(SELECT 1 FROM pop_lifecycle_head WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND revision=NEW.first_rev AND state_hash=NEW.first_hash);
END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_event_insert BEFORE INSERT ON pop_lifecycle_events BEGIN
 SELECT RAISE(ABORT,'lifecycle-event-stale') WHERE NOT EXISTS(
 SELECT 1 FROM pop_lifecycle_batches b JOIN pop_lifecycle_head h ON h.pilot_id=b.pilot_id AND h.epoch=b.epoch
 WHERE b.pilot_id=NEW.pilot_id AND b.epoch=NEW.epoch AND b.id=NEW.batch_id AND b.status='queued' AND b.cursor=NEW.idx
 AND h.revision=NEW.expected_rev AND h.state_hash=NEW.before_hash
 AND json_extract(b.plan,'$['||NEW.idx||'].command.intent.eventId')=NEW.event_id
 AND json_extract(b.plan,'$['||NEW.idx||'].before')=NEW.before_hash AND json_extract(b.plan,'$['||NEW.idx||'].after')=NEW.after_hash
 AND json_extract(b.plan,'$['||NEW.idx||'].receipt')=NEW.result
 AND json_extract(b.plan,'$['||NEW.idx||'].command.intent.expectedRevision')=NEW.expected_rev);
END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_source_insert BEFORE INSERT ON pop_lifecycle_sources BEGIN
 SELECT RAISE(ABORT,'lifecycle-source-unverified') WHERE NOT EXISTS(
 SELECT 1 FROM pop_lifecycle_events e JOIN pop_lifecycle_batches b ON b.pilot_id=e.pilot_id AND b.epoch=e.epoch AND b.id=e.batch_id
 JOIN json_each(b.plan,'$['||e.idx||'].refs') r ON r.value=NEW.ref
 WHERE e.pilot_id=NEW.pilot_id AND e.epoch=NEW.epoch AND e.event_id=NEW.event_id AND e.idx=b.cursor AND b.status='queued');
END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_batch_update BEFORE UPDATE ON pop_lifecycle_batches BEGIN
 SELECT RAISE(ABORT,'lifecycle-cursor') WHERE OLD.pilot_id!=NEW.pilot_id OR OLD.epoch!=NEW.epoch OR OLD.id!=NEW.id OR OLD.status!='queued' OR NEW.cursor!=OLD.cursor+1
 OR NEW.definition!=OLD.definition OR NEW.clock!=OLD.clock OR NEW.plan!=OLD.plan OR NEW.steps!=OLD.steps
 OR NEW.first_rev!=OLD.first_rev OR NEW.last_rev!=OLD.last_rev OR NEW.first_hash!=OLD.first_hash OR NEW.last_hash!=OLD.last_hash
 OR NOT EXISTS(SELECT 1 FROM pop_lifecycle_events e JOIN pop_lifecycle_head h ON h.pilot_id=e.pilot_id AND h.epoch=e.epoch
 WHERE e.pilot_id=NEW.pilot_id AND e.epoch=NEW.epoch AND e.batch_id=NEW.id AND e.idx=OLD.cursor
 AND h.revision=e.expected_rev+1 AND h.state_hash=e.after_hash);
END;
-- statement
CREATE TRIGGER IF NOT EXISTS pop_lifecycle_assert_finish BEFORE INSERT ON pop_lifecycle_assert BEGIN
 SELECT RAISE(ABORT,'lifecycle-scope') WHERE NOT ((SELECT count(*) FROM pop_lifecycle_meta)=1 AND EXISTS(SELECT 1 FROM pop_lifecycle_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-pop-lifecycle-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT GLOB 'sqlite_*' AND lower(name) NOT IN ('pop_lifecycle_meta','pop_lifecycle_head','pop_lifecycle_batches','pop_lifecycle_events','pop_lifecycle_sources','pop_lifecycle_assert','pop_lifecycle_clock_head','pop_lifecycle_clock_requests','pop_lifecycle_clock_assert','_cf_kv','_cf_metadata')));
 SELECT RAISE(ABORT,'lifecycle-head-not-committed') WHERE NOT EXISTS(
 SELECT 1 FROM pop_lifecycle_head WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND revision=NEW.revision AND state_hash=NEW.state_hash AND body=NEW.state_body
 AND clock_version=NEW.clock_version AND world_ms=NEW.world_ms AND motion_ms=NEW.motion_ms);
 SELECT RAISE(ABORT,'lifecycle-batch-not-committed') WHERE NEW.kind='enqueue' AND NOT EXISTS(
 SELECT 1 FROM pop_lifecycle_batches WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND id=NEW.batch_id AND cursor=0 AND status='queued'
 AND first_rev=NEW.revision AND first_hash=NEW.state_hash);
 SELECT RAISE(ABORT,'lifecycle-event-not-committed') WHERE NEW.kind='event' AND (
 NOT EXISTS(SELECT 1 FROM pop_lifecycle_events e JOIN pop_lifecycle_batches b ON b.pilot_id=e.pilot_id AND b.epoch=e.epoch AND b.id=e.batch_id
 WHERE e.pilot_id=NEW.pilot_id AND e.epoch=NEW.epoch AND e.batch_id=NEW.batch_id AND e.idx=NEW.idx AND e.event_id=NEW.event_id
 AND e.expected_rev=NEW.revision-1 AND e.after_hash=NEW.state_hash AND e.result=NEW.result AND b.cursor=NEW.idx+1)
 OR (SELECT count(*) FROM pop_lifecycle_sources WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND event_id=NEW.event_id)!=json_array_length(NEW.refs)
 OR EXISTS(SELECT 1 FROM json_each(NEW.refs) r WHERE NOT EXISTS(SELECT 1 FROM pop_lifecycle_sources WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND event_id=NEW.event_id AND ref=r.value)));
 SELECT RAISE(IGNORE);
END;


