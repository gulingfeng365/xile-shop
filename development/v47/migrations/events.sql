-- Isolated XILE_WORLD_DB only. Additive. Depends on authoritative world clock.
CREATE TABLE IF NOT EXISTS xile_gather_events(
  id TEXT PRIMARY KEY CHECK(length(id)=36),
  organizer TEXT NOT NULL CHECK(length(organizer)=64),
  kind TEXT NOT NULL CHECK(kind IN ('book-club','park-walk','photo-meet')),
  start_ms INTEGER NOT NULL,
  end_ms INTEGER NOT NULL CHECK(end_ms=start_ms+7200000),
  capacity INTEGER NOT NULL CHECK(capacity BETWEEN 2 AND 8),
  cancelled INTEGER NOT NULL DEFAULT 0 CHECK(cancelled IN (0,1))
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_gather_schedule ON xile_gather_events(cancelled,start_ms,end_ms);
CREATE INDEX IF NOT EXISTS xile_gather_organizer ON xile_gather_events(organizer,start_ms);
CREATE TABLE IF NOT EXISTS xile_gather_guests(
  eid TEXT NOT NULL REFERENCES xile_gather_events(id),
  actor TEXT NOT NULL CHECK(length(actor)=64),
  PRIMARY KEY(eid,actor)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_gather_by_guest ON xile_gather_guests(actor,eid);
CREATE TABLE IF NOT EXISTS xile_gather_receipts(
  actor TEXT NOT NULL CHECK(length(actor)=64),
  request_key TEXT NOT NULL CHECK(length(request_key)=64),
  proof TEXT NOT NULL CHECK(length(proof)=64),
  op TEXT NOT NULL CHECK(op IN ('create','join','leave','cancel')),
  eid TEXT NOT NULL CHECK(length(eid)=36),
  kind TEXT CHECK(kind IN ('book-club','park-walk','photo-meet')),
  start_ms INTEGER,
  capacity INTEGER CHECK(capacity BETWEEN 2 AND 8),
  world_ms INTEGER NOT NULL,
  server_ms INTEGER NOT NULL,
  PRIMARY KEY(actor,request_key),
  CHECK((op='create' AND kind IS NOT NULL AND start_ms IS NOT NULL AND capacity IS NOT NULL)
     OR (op<>'create' AND kind IS NULL AND start_ms IS NULL AND capacity IS NULL))
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_gather_rate ON xile_gather_receipts(actor,server_ms DESC);
CREATE TRIGGER IF NOT EXISTS xile_gather_validate
BEFORE INSERT ON xile_gather_receipts
BEGIN
  SELECT CASE WHEN
    (SELECT count(*) FROM (SELECT 1 FROM xile_gather_receipts r
      WHERE r.actor=NEW.actor AND r.server_ms>NEW.server_ms-60000 LIMIT 12))>=12
    THEN RAISE(ABORT,'gather-rate') END;
  SELECT CASE WHEN NEW.op='create' AND (
    NEW.start_ms<NEW.world_ms+600000 OR NEW.start_ms>NEW.world_ms+604800000 OR
    (NEW.start_ms+28800000)%1800000<>0 OR
    EXISTS(SELECT 1 FROM xile_gather_events e WHERE e.cancelled=0 AND e.kind=NEW.kind
       AND e.start_ms<NEW.start_ms+7200000 AND e.start_ms>NEW.start_ms-7200000) OR
    (SELECT count(*) FROM xile_gather_events e WHERE e.organizer=NEW.actor AND e.cancelled=0 AND e.start_ms>NEW.world_ms)>=2
  ) THEN RAISE(ABORT,'gather-schedule') END;
  SELECT CASE WHEN NEW.op<>'create' AND NOT EXISTS(
    SELECT 1 FROM xile_gather_events e WHERE e.id=NEW.eid AND e.cancelled=0 AND e.start_ms>NEW.world_ms
    AND (
      (NEW.op='cancel' AND e.organizer=NEW.actor) OR
      (NEW.op='leave' AND e.organizer<>NEW.actor AND EXISTS(
        SELECT 1 FROM xile_gather_guests g WHERE g.eid=e.id AND g.actor=NEW.actor)) OR
      (NEW.op='join' AND e.organizer<>NEW.actor AND NOT EXISTS(
        SELECT 1 FROM xile_gather_guests g WHERE g.eid=e.id AND g.actor=NEW.actor)
       AND (SELECT count(*) FROM xile_gather_guests g WHERE g.eid=e.id)<e.capacity-1
       AND NOT EXISTS(SELECT 1 FROM xile_gather_guests g JOIN xile_gather_events x ON x.id=g.eid
        WHERE g.actor=NEW.actor AND x.cancelled=0 AND x.start_ms<e.end_ms AND x.start_ms>e.start_ms-7200000)
       AND NOT EXISTS(SELECT 1 FROM xile_gather_events x WHERE x.organizer=NEW.actor AND x.cancelled=0
        AND x.start_ms<e.end_ms AND x.start_ms>e.start_ms-7200000))
    )
  ) THEN RAISE(ABORT,'gather-unavailable') END;
  SELECT CASE WHEN NEW.op='create' AND (
    EXISTS(SELECT 1 FROM xile_gather_events e WHERE e.organizer=NEW.actor AND e.cancelled=0
      AND e.start_ms<NEW.start_ms+7200000 AND e.start_ms>NEW.start_ms-7200000)
    OR EXISTS(SELECT 1 FROM xile_gather_guests g JOIN xile_gather_events e ON e.id=g.eid
      WHERE g.actor=NEW.actor AND e.cancelled=0 AND e.start_ms<NEW.start_ms+7200000 AND e.start_ms>NEW.start_ms-7200000)
  ) THEN RAISE(ABORT,'gather-unavailable') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_gather_apply
AFTER INSERT ON xile_gather_receipts
BEGIN
  INSERT INTO xile_gather_events(id,organizer,kind,start_ms,end_ms,capacity)
    SELECT NEW.eid,NEW.actor,NEW.kind,NEW.start_ms,NEW.start_ms+7200000,NEW.capacity WHERE NEW.op='create';
  INSERT INTO xile_gather_guests(eid,actor)
    SELECT NEW.eid,NEW.actor WHERE NEW.op='join';
  DELETE FROM xile_gather_guests WHERE eid=NEW.eid AND actor=NEW.actor AND NEW.op='leave';
  UPDATE xile_gather_events SET cancelled=1 WHERE id=NEW.eid AND organizer=NEW.actor AND NEW.op='cancel';
END;
