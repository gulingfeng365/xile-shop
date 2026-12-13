-- Candidate append-only projection of verified fictional residency and life
-- events. No public writer; sourcing a row requires a trusted world service.
CREATE TABLE IF NOT EXISTS xile_c38_civic_events (
 seq INTEGER PRIMARY KEY,
 event_id TEXT NOT NULL UNIQUE CHECK(length(event_id) BETWEEN 1 AND 64),
 ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 1 AND 100000000),
 cid TEXT NOT NULL CHECK(length(cid)=11 AND cid GLOB 'PN[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'),
 world_ms INTEGER NOT NULL CHECK(world_ms BETWEEN 1767225600000 AND 253402271999999),
 clock_revision INTEGER NOT NULL CHECK(clock_revision BETWEEN 1 AND 2147483647),
 kind TEXT NOT NULL CHECK(kind IN ('residence','outside','deceased')),
 district INTEGER,
 station INTEGER,
 source_root TEXT NOT NULL CHECK(length(source_root)=64 AND source_root NOT GLOB '*[^a-f0-9]*'),
 UNIQUE(ordinal,world_ms),
 CHECK((kind='residence' AND district IS NOT NULL AND station IS NOT NULL AND district BETWEEN 0 AND 7
   AND station BETWEEN district*16 AND district*16+15)
   OR (kind IN ('outside','deceased') AND district IS NULL AND station IS NULL))
) STRICT;
CREATE INDEX IF NOT EXISTS xile_c38_civic_by_ordinal
 ON xile_c38_civic_events(ordinal,world_ms,seq);
CREATE TRIGGER IF NOT EXISTS xile_c38_civic_no_update BEFORE UPDATE ON xile_c38_civic_events BEGIN
 SELECT RAISE(ABORT,'immutable civic world projection');
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_civic_no_delete BEFORE DELETE ON xile_c38_civic_events BEGIN
 SELECT RAISE(ABORT,'immutable civic world projection');
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_civic_death_terminal BEFORE INSERT ON xile_c38_civic_events BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_c38_civic_events e WHERE e.ordinal=NEW.ordinal AND e.kind='deceased' AND e.world_ms<=NEW.world_ms)
   OR (NEW.kind='deceased' AND EXISTS(SELECT 1 FROM xile_c38_civic_events e WHERE e.ordinal=NEW.ordinal AND e.world_ms>=NEW.world_ms))
 THEN RAISE(ABORT,'conflicting deceased lifecycle') END;
END;

-- One row per new fictional resident; existing census rows are never expanded
-- into D1. Born CIDs occupy a disjoint range above the C38 source's 37,881,356.
CREATE TABLE IF NOT EXISTS xile_c38_civic_births (
 seq INTEGER PRIMARY KEY CHECK(seq BETWEEN 1 AND 75000000),
 birth_event_id TEXT NOT NULL UNIQUE CHECK(length(birth_event_id) BETWEEN 1 AND 64),
 birth_world_ms INTEGER NOT NULL CHECK(birth_world_ms BETWEEN 1767225600000 AND 253402271999999),
 clock_revision INTEGER NOT NULL CHECK(clock_revision BETWEEN 1 AND 2147483647),
 district INTEGER NOT NULL CHECK(district BETWEEN 0 AND 7),
 station INTEGER NOT NULL CHECK(station BETWEEN district*16 AND district*16+15),
 source_root TEXT NOT NULL CHECK(length(source_root)=64 AND source_root NOT GLOB '*[^a-f0-9]*')
) STRICT;
CREATE TRIGGER IF NOT EXISTS xile_c38_birth_append_order AFTER INSERT ON xile_c38_civic_births BEGIN
 SELECT CASE WHEN NEW.seq != COALESCE((SELECT max(seq) FROM xile_c38_civic_births WHERE seq<NEW.seq),0)+1
  OR EXISTS(SELECT 1 FROM xile_c38_civic_births WHERE seq>NEW.seq)
  OR EXISTS(SELECT 1 FROM xile_c38_civic_births WHERE seq=NEW.seq-1
             AND (birth_world_ms>NEW.birth_world_ms OR clock_revision>NEW.clock_revision))
 THEN RAISE(ABORT,'inconsistent birth ledger order') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_birth_no_update BEFORE UPDATE ON xile_c38_civic_births BEGIN
 SELECT RAISE(ABORT,'immutable birth ledger');
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_birth_no_delete BEFORE DELETE ON xile_c38_civic_births BEGIN
 SELECT RAISE(ABORT,'immutable birth ledger');
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_civic_born_exists BEFORE INSERT ON xile_c38_civic_events
WHEN NEW.ordinal>25000000 BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM xile_c38_civic_births b WHERE b.seq=NEW.ordinal-25000000
   AND NEW.cid=printf('PN%09d',40000000+b.seq) AND NEW.world_ms>=b.birth_world_ms
   AND NEW.clock_revision>=b.clock_revision)
 THEN RAISE(ABORT,'event is not bound to a registered birth') END;
END;
-- SQLite REPLACE does not reliably fire DELETE triggers. Guard the unique
-- conflict keys on insert, and enforce a gapless monotone high-water ledger.
CREATE TRIGGER IF NOT EXISTS xile_c38_civic_no_replace BEFORE INSERT ON xile_c38_civic_events BEGIN
 SELECT CASE WHEN NEW.seq=0 OR EXISTS(
  SELECT 1 FROM xile_c38_civic_events WHERE seq=NEW.seq OR event_id=NEW.event_id
     OR (ordinal=NEW.ordinal AND world_ms=NEW.world_ms))
 THEN RAISE(ABORT,'civic event already exists') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_civic_seq_order AFTER INSERT ON xile_c38_civic_events BEGIN
 SELECT CASE WHEN NEW.seq<=0 OR NEW.seq != COALESCE((SELECT max(seq) FROM xile_c38_civic_events WHERE seq<NEW.seq),0)+1
  OR EXISTS(SELECT 1 FROM xile_c38_civic_events WHERE seq>NEW.seq)
 THEN RAISE(ABORT,'inconsistent civic event sequence') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_birth_no_replace BEFORE INSERT ON xile_c38_civic_births BEGIN
 SELECT CASE WHEN NEW.seq=0 OR EXISTS(
  SELECT 1 FROM xile_c38_civic_births WHERE seq=NEW.seq OR birth_event_id=NEW.birth_event_id)
 THEN RAISE(ABORT,'birth event already exists') END;
END;
CREATE INDEX IF NOT EXISTS xile_c38_civic_by_cid ON xile_c38_civic_events(cid,ordinal);
CREATE TRIGGER IF NOT EXISTS xile_c38_civic_identity_stable BEFORE INSERT ON xile_c38_civic_events BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_c38_civic_events WHERE ordinal=NEW.ordinal AND cid<>NEW.cid)
 OR EXISTS(SELECT 1 FROM xile_c38_civic_events WHERE cid=NEW.cid AND ordinal<>NEW.ordinal)
 THEN RAISE(ABORT,'conflicting civic identity binding') END;
END;
