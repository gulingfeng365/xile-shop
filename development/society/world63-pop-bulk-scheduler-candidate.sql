-- Source-only additive candidate, no official migration or activation.
CREATE TABLE world63_pop_bulk_scheduler_job_v1(
 job_id TEXT PRIMARY KEY,manifest_hash TEXT NOT NULL UNIQUE CHECK(length(manifest_hash)=64),
 scope_key TEXT NOT NULL CHECK(length(scope_key)=64),manifest_json TEXT NOT NULL CHECK(json_valid(manifest_json)),
 approved_count INTEGER NOT NULL CHECK(approved_count BETWEEN 2 AND 2000000),
 group_count INTEGER NOT NULL CHECK(group_count BETWEEN 1 AND 3910),
 next_index INTEGER NOT NULL DEFAULT 0 CHECK(next_index BETWEEN 0 AND group_count),
 created_real_ms INTEGER NOT NULL CHECK(created_real_ms>=0)
);
CREATE TABLE world63_pop_bulk_scheduler_lease_v1(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),token TEXT NOT NULL UNIQUE,job_id TEXT NOT NULL REFERENCES world63_pop_bulk_scheduler_job_v1(job_id),
 expires_real_ms INTEGER NOT NULL CHECK(expires_real_ms>0)
);
CREATE TABLE world63_pop_bulk_scheduler_group_v1(
 job_id TEXT NOT NULL REFERENCES world63_pop_bulk_scheduler_job_v1(job_id),group_index INTEGER NOT NULL CHECK(group_index>=0),
 group_hash TEXT NOT NULL CHECK(length(group_hash)=64),lanes_json TEXT NOT NULL CHECK(json_valid(lanes_json)),
 people_count INTEGER NOT NULL CHECK(people_count BETWEEN 2 AND 1536),token TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('reserved','durable','blocked')),confirmed_new INTEGER CHECK(confirmed_new BETWEEN 0 AND people_count),
 started_real_ms INTEGER NOT NULL CHECK(started_real_ms>=0),finished_real_ms INTEGER,detail TEXT,
 CHECK((status='reserved' AND confirmed_new IS NULL AND finished_real_ms IS NULL AND detail IS NULL)
 OR (status='durable' AND finished_real_ms IS NOT NULL AND finished_real_ms>=started_real_ms AND detail IS NOT NULL)
 OR (status='blocked' AND confirmed_new IS NULL AND finished_real_ms IS NOT NULL AND finished_real_ms>=started_real_ms AND detail IS NOT NULL)),
 PRIMARY KEY(job_id,group_index),UNIQUE(job_id,group_hash)
);
CREATE INDEX world63_pop_bulk_scheduler_group_state_v1 ON world63_pop_bulk_scheduler_group_v1(status,job_id);
CREATE TRIGGER world63_pop_bulk_scheduler_job_overlap_v1 BEFORE INSERT ON world63_pop_bulk_scheduler_job_v1 BEGIN
 SELECT RAISE(ABORT,'bulk scheduler approved scope overlap') WHERE EXISTS(
 SELECT 1 FROM world63_pop_bulk_scheduler_job_v1 j CROSS JOIN json_each(j.manifest_json,'$.ranges') a CROSS JOIN json_each(NEW.manifest_json,'$.ranges') b
 WHERE j.scope_key=NEW.scope_key AND json_extract(a.value,'$.originDistrict')=json_extract(b.value,'$.originDistrict')
 AND json_extract(a.value,'$.firstOrdinal')<=json_extract(b.value,'$.lastOrdinal')
 AND json_extract(a.value,'$.lastOrdinal')>=json_extract(b.value,'$.firstOrdinal'));
END;
CREATE TRIGGER world63_pop_bulk_scheduler_job_guard_v1 BEFORE UPDATE ON world63_pop_bulk_scheduler_job_v1 BEGIN
 SELECT RAISE(ABORT,'bulk scheduler immutable manifest/cursor conflict') WHERE
 OLD.job_id IS NOT NEW.job_id OR OLD.manifest_hash IS NOT NEW.manifest_hash OR OLD.scope_key IS NOT NEW.scope_key
 OR OLD.manifest_json IS NOT NEW.manifest_json OR OLD.approved_count IS NOT NEW.approved_count OR OLD.group_count IS NOT NEW.group_count OR OLD.created_real_ms IS NOT NEW.created_real_ms
 OR NEW.next_index<=OLD.next_index OR NEW.next_index>OLD.next_index+2
 OR (SELECT count(*) FROM world63_pop_bulk_scheduler_group_v1 g JOIN world63_pop_bulk_scheduler_lease_v1 l ON l.job_id=g.job_id AND l.token=g.token
 WHERE g.job_id=OLD.job_id AND g.group_index>=OLD.next_index AND g.group_index<NEW.next_index AND g.status='reserved')<>NEW.next_index-OLD.next_index;
END;
CREATE TRIGGER world63_pop_bulk_scheduler_job_delete_v1 BEFORE DELETE ON world63_pop_bulk_scheduler_job_v1 BEGIN SELECT RAISE(ABORT,'bulk scheduler manifest immutable'); END;
CREATE TRIGGER world63_pop_bulk_scheduler_group_insert_v1 BEFORE INSERT ON world63_pop_bulk_scheduler_group_v1 BEGIN
 SELECT RAISE(ABORT,'bulk scheduler reservation conflict') WHERE NEW.status<>'reserved' OR NOT EXISTS(
 SELECT 1 FROM world63_pop_bulk_scheduler_job_v1 j JOIN world63_pop_bulk_scheduler_lease_v1 l ON l.job_id=j.job_id
 WHERE j.job_id=NEW.job_id AND l.token=NEW.token AND l.expires_real_ms>NEW.started_real_ms AND NEW.group_index BETWEEN j.next_index AND j.next_index+1 AND NEW.group_index<j.group_count);
END;
CREATE TRIGGER world63_pop_bulk_scheduler_group_guard_v1 BEFORE UPDATE ON world63_pop_bulk_scheduler_group_v1 BEGIN
 SELECT RAISE(ABORT,'bulk scheduler immutable reservation') WHERE
 OLD.job_id IS NOT NEW.job_id OR OLD.group_index IS NOT NEW.group_index OR OLD.group_hash IS NOT NEW.group_hash OR OLD.lanes_json IS NOT NEW.lanes_json
 OR OLD.people_count IS NOT NEW.people_count OR OLD.token IS NOT NEW.token OR OLD.started_real_ms IS NOT NEW.started_real_ms
 OR NOT ((OLD.status='reserved' AND NEW.status IN ('durable','blocked')) OR (OLD.status='blocked' AND NEW.status='durable' AND NEW.confirmed_new IS NULL));
END;
CREATE TRIGGER world63_pop_bulk_scheduler_group_delete_v1 BEFORE DELETE ON world63_pop_bulk_scheduler_group_v1 BEGIN SELECT RAISE(ABORT,'bulk scheduler reservation immutable'); END;
