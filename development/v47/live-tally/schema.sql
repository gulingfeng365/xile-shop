-- Integration candidate only; no connection to the already-open legacy poll.
CREATE TABLE IF NOT EXISTS xile_new_referendum (
  id TEXT PRIMARY KEY,
  rule TEXT NOT NULL CHECK(rule='xile-next-referendum-equal-v1'),
  registry TEXT NOT NULL CHECK(length(registry)=64),
  commitment TEXT NOT NULL CHECK(length(commitment)=64),
  start_ms INTEGER NOT NULL,
  end_ms INTEGER NOT NULL CHECK(end_ms>start_ms),
  chunks INTEGER NOT NULL CHECK(chunks BETWEEN 1 AND 10000),
  player_roll INTEGER NOT NULL CHECK(player_roll>=0),
  npc_roll INTEGER NOT NULL CHECK(npc_roll>=0),
  closed_by_ms INTEGER CHECK(closed_by_ms>=end_ms)
);
CREATE TABLE IF NOT EXISTS xile_new_referendum_progress (
  election_id TEXT NOT NULL REFERENCES xile_new_referendum(id),
  source TEXT NOT NULL CHECK(source IN ('political-npc','player')),
  part INTEGER NOT NULL CHECK(part>=0 AND (source!='player' OR part=0)),
  digest TEXT NOT NULL CHECK(length(digest)=64),
  counted_ms INTEGER NOT NULL,
  registered INTEGER NOT NULL CHECK(registered>=0),
  yes INTEGER NOT NULL CHECK(yes>=0),
  no INTEGER NOT NULL CHECK(no>=0),
  invalid INTEGER NOT NULL CHECK(invalid>=0),
  blank INTEGER NOT NULL CHECK(blank>=0),
  PRIMARY KEY(election_id,source,part),
  CHECK(registered>=yes+no+invalid+blank)
);
CREATE TRIGGER IF NOT EXISTS xile_new_progress_guard
BEFORE INSERT ON xile_new_referendum_progress BEGIN
  SELECT CASE WHEN NOT EXISTS
    (SELECT 1 FROM xile_new_referendum e WHERE e.id=NEW.election_id
    AND e.closed_by_ms IS NOT NULL AND NEW.counted_ms>=e.closed_by_ms
    AND ((NEW.source='political-npc' AND NEW.part<e.chunks) OR (NEW.source='player' AND NEW.registered=e.player_roll)))
  THEN RAISE(ABORT,'chunk is not part of a closed referendum') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_new_progress_immutable_update BEFORE UPDATE ON xile_new_referendum_progress BEGIN
  SELECT RAISE(ABORT,'sealed count');
END;
CREATE TRIGGER IF NOT EXISTS xile_new_progress_immutable_delete BEFORE DELETE ON xile_new_referendum_progress BEGIN
  SELECT RAISE(ABORT,'sealed count');
END;
CREATE TRIGGER IF NOT EXISTS xile_new_event_frozen_only BEFORE UPDATE ON xile_new_referendum BEGIN
  SELECT CASE WHEN OLD.closed_by_ms IS NOT NULL OR NEW.closed_by_ms IS NULL
    OR OLD.id IS NOT NEW.id OR OLD.rule IS NOT NEW.rule OR OLD.registry IS NOT NEW.registry
    OR OLD.commitment IS NOT NEW.commitment OR OLD.start_ms IS NOT NEW.start_ms OR OLD.end_ms IS NOT NEW.end_ms
    OR OLD.chunks IS NOT NEW.chunks OR OLD.player_roll IS NOT NEW.player_roll OR OLD.npc_roll IS NOT NEW.npc_roll
    THEN RAISE(ABORT,'frozen referendum rules') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_new_event_no_delete BEFORE DELETE ON xile_new_referendum BEGIN
  SELECT RAISE(ABORT,'frozen referendum rules');
END;
