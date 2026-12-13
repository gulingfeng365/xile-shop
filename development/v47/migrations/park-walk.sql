-- XILE_WORLD_DB only. Private leisure completion, no payout or rank.
CREATE TABLE IF NOT EXISTS xile_park_walk_events(
 actor TEXT NOT NULL CHECK(length(actor)=64),
 receipt TEXT NOT NULL CHECK(length(receipt)=64),
 proof TEXT NOT NULL CHECK(length(proof)=64),
 trip TEXT NOT NULL CHECK(length(trip)=36),
 step INTEGER NOT NULL CHECK(step BETWEEN 0 AND 4),
 kind TEXT NOT NULL CHECK(kind IN ('stamp','quit')),
 world_ms INTEGER NOT NULL,
 server_ms INTEGER NOT NULL,
 PRIMARY KEY(actor,receipt),
 UNIQUE(actor,trip,step),
 CHECK(step<>0 OR kind='stamp')
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_park_walk_last ON xile_park_walk_events(actor,server_ms DESC,step DESC);
CREATE INDEX IF NOT EXISTS xile_park_walk_done ON xile_park_walk_events(actor,world_ms DESC) WHERE step=4 AND kind='stamp';
CREATE TRIGGER IF NOT EXISTS xile_park_walk_guard
BEFORE INSERT ON xile_park_walk_events
BEGIN
 SELECT CASE WHEN (
   SELECT count(*) FROM (SELECT 1 FROM xile_park_walk_events WHERE actor=NEW.actor AND server_ms>NEW.server_ms-60000 LIMIT 12)
 )>=12 THEN RAISE(ABORT,'park-rate') END;
 SELECT CASE WHEN NEW.step=0 AND EXISTS(
  SELECT 1 FROM (SELECT trip,step,kind,world_ms FROM xile_park_walk_events WHERE actor=NEW.actor ORDER BY server_ms DESC,step DESC LIMIT 1)
   WHERE step<4 AND kind='stamp' AND world_ms>=NEW.world_ms-43200000
 ) THEN RAISE(ABORT,'park-current') END;
 SELECT CASE WHEN NEW.step>0 AND NOT EXISTS(
  SELECT 1 FROM (SELECT trip,step,kind,world_ms FROM xile_park_walk_events WHERE actor=NEW.actor ORDER BY server_ms DESC,step DESC LIMIT 1)
   WHERE trip=NEW.trip AND step=NEW.step-1 AND kind='stamp' AND world_ms>=NEW.world_ms-43200000
   AND (NEW.kind='quit' OR NEW.world_ms>=world_ms+120000)
 ) THEN RAISE(ABORT,'park-step') END;
END;
