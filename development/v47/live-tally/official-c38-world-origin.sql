-- XILE_WORLD_DB only. Requires world-clock.sql and c38-eligibility-freeze.sql.
-- Installation does not activate the world, seed a poll or create any events.
CREATE TABLE IF NOT EXISTS xile_c38_origin (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 revision INTEGER NOT NULL, world_ms INTEGER NOT NULL, server_ms INTEGER NOT NULL,
 root TEXT NOT NULL CHECK(length(root)=64), signature TEXT NOT NULL CHECK(length(signature)=128)
) STRICT;
CREATE TABLE IF NOT EXISTS xile_c38_source (
 seq INTEGER PRIMARY KEY,
 event_id TEXT NOT NULL UNIQUE, kind TEXT NOT NULL CHECK(kind IN ('birth','residence','outside','deceased')),
 ordinal INTEGER,cid TEXT,district INTEGER,station INTEGER,
 world_ms INTEGER NOT NULL, revision INTEGER NOT NULL, source_root TEXT NOT NULL,
 publisher TEXT NOT NULL, signature TEXT NOT NULL CHECK(length(signature)=128),
 birth_water INTEGER NOT NULL, event_water INTEGER NOT NULL,
 CHECK(seq>0 AND birth_water>=0 AND event_water>=0 AND seq=birth_water+event_water),
 CHECK((kind='birth' AND ordinal IS NULL AND cid IS NULL) OR
       (kind!='birth' AND ordinal IS NOT NULL AND cid IS NOT NULL))
) STRICT;
CREATE TABLE IF NOT EXISTS xile_c38_exports (
 basis TEXT PRIMARY KEY NOT NULL, contest TEXT NOT NULL, cutoff INTEGER NOT NULL, revision INTEGER NOT NULL,
 water INTEGER NOT NULL, digest TEXT NOT NULL UNIQUE,
 body TEXT NOT NULL CHECK(length(body)<4096 AND json_valid(body)), signature TEXT NOT NULL CHECK(length(signature)=128)
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_c38_exports_cutoff ON xile_c38_exports(cutoff);

CREATE TRIGGER IF NOT EXISTS xile_c38_origin_once BEFORE INSERT ON xile_c38_origin
BEGIN
 SELECT RAISE(ABORT,'invalid C38 origin') WHERE EXISTS(SELECT 1 FROM xile_c38_origin)
 OR EXISTS(SELECT 1 FROM xile_c38_civic_births) OR EXISTS(SELECT 1 FROM xile_c38_civic_events)
 OR EXISTS(SELECT 1 FROM xile_c38_source) OR EXISTS(SELECT 1 FROM xile_c38_exports)
 OR NOT EXISTS(SELECT 1 FROM xile_world_now WHERE rate=50 AND revision=NEW.revision
   AND NEW.server_ms BETWEEN anchor_server_ms AND server_ms AND NEW.server_ms>=server_ms-120000
   AND NEW.world_ms=anchor_world_ms+50*(NEW.server_ms-anchor_server_ms));
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_source_append BEFORE INSERT ON xile_c38_source
BEGIN
 SELECT RAISE(ABORT,'invalid C38 source position') WHERE
 NEW.seq!=1+coalesce((SELECT max(seq) FROM xile_c38_source),0) OR EXISTS(SELECT 1 FROM xile_c38_source WHERE event_id=NEW.event_id)
 OR NEW.birth_water!=coalesce((SELECT max(seq) FROM xile_c38_civic_births),0)+(NEW.kind='birth')
 OR NEW.event_water!=coalesce((SELECT max(seq) FROM xile_c38_civic_events),0)+(NEW.kind!='birth')
 OR NOT EXISTS(SELECT 1 FROM xile_c38_origin o CROSS JOIN xile_world_now c WHERE c.rate=50 AND c.revision=NEW.revision
  AND NEW.world_ms BETWEEN max(o.world_ms,c.anchor_world_ms) AND c.world_ms)
 OR EXISTS(SELECT 1 FROM xile_c38_exports WHERE cutoff>=NEW.world_ms)
 OR EXISTS(SELECT 1 FROM xile_c38_source WHERE seq=NEW.seq-1 AND world_ms>NEW.world_ms);
END;
-- The upstream append and its projection succeed or fail together. The existing
-- projection's born-CID, immutable identity and terminal death constraints apply.
CREATE TRIGGER IF NOT EXISTS xile_c38_source_newborn AFTER INSERT ON xile_c38_source WHEN NEW.kind='birth'
BEGIN
 INSERT INTO xile_c38_civic_births(seq,birth_event_id,birth_world_ms,clock_revision,district,station,source_root)
 VALUES(NEW.birth_water,NEW.event_id,NEW.world_ms,NEW.revision,NEW.district,NEW.station,NEW.source_root);
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_source_change AFTER INSERT ON xile_c38_source WHEN NEW.kind!='birth'
BEGIN
 INSERT INTO xile_c38_civic_events(seq,event_id,ordinal,cid,world_ms,clock_revision,kind,district,station,source_root)
 VALUES(NEW.event_water,NEW.event_id,NEW.ordinal,NEW.cid,NEW.world_ms,NEW.revision,NEW.kind,NEW.district,NEW.station,NEW.source_root);
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_source_birth_required BEFORE INSERT ON xile_c38_civic_births
WHEN EXISTS(SELECT 1 FROM xile_c38_origin)
BEGIN
 SELECT RAISE(ABORT,'C38 source required') WHERE NOT EXISTS(
  SELECT 1 FROM xile_c38_source WHERE event_id=NEW.birth_event_id AND birth_water=NEW.seq AND kind='birth'
    AND world_ms=NEW.birth_world_ms AND revision=NEW.clock_revision AND source_root=NEW.source_root
    AND district=NEW.district AND station=NEW.station);
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_source_event_required BEFORE INSERT ON xile_c38_civic_events
WHEN EXISTS(SELECT 1 FROM xile_c38_origin)
BEGIN
 SELECT RAISE(ABORT,'C38 source required') WHERE NOT EXISTS(
  SELECT 1 FROM xile_c38_source WHERE event_id=NEW.event_id AND event_water=NEW.seq AND kind=NEW.kind
    AND ordinal=NEW.ordinal AND cid=NEW.cid AND world_ms=NEW.world_ms AND revision=NEW.clock_revision
    AND source_root=NEW.source_root AND district IS NEW.district AND station IS NEW.station);
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_exports_once BEFORE INSERT ON xile_c38_exports
BEGIN
 SELECT RAISE(ABORT,'invalid C38 attestation') WHERE
 EXISTS(SELECT 1 FROM xile_c38_exports WHERE basis=NEW.basis OR digest=NEW.digest)
 OR NEW.water!=coalesce((SELECT max(seq) FROM xile_c38_source),0)
 OR EXISTS(SELECT 1 FROM xile_c38_source WHERE seq=NEW.water AND world_ms>NEW.cutoff)
 OR NOT EXISTS(SELECT 1 FROM xile_c38_origin o CROSS JOIN xile_world_now c WHERE c.rate=50 AND c.revision=NEW.revision
  AND NEW.cutoff BETWEEN max(c.anchor_world_ms,o.world_ms,c.world_ms-6000000) AND c.world_ms);
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_origin_no_update BEFORE UPDATE ON xile_c38_origin
BEGIN SELECT RAISE(ABORT,'immutable C38 origin'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_origin_no_delete BEFORE DELETE ON xile_c38_origin
BEGIN SELECT RAISE(ABORT,'immutable C38 origin'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_source_no_update BEFORE UPDATE ON xile_c38_source
BEGIN SELECT RAISE(ABORT,'immutable C38 source'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_source_no_delete BEFORE DELETE ON xile_c38_source
BEGIN SELECT RAISE(ABORT,'immutable C38 source'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_exports_no_update BEFORE UPDATE ON xile_c38_exports
BEGIN SELECT RAISE(ABORT,'immutable C38 exports'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_exports_no_delete BEFORE DELETE ON xile_c38_exports
BEGIN SELECT RAISE(ABORT,'immutable C38 exports'); END;
