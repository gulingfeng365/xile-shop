-- One score per signed-in account. Erasing clears the score but retains its CAS revision.
CREATE TABLE IF NOT EXISTS xile_music_scores (
  owner TEXT PRIMARY KEY NOT NULL CHECK(length(owner)=64),
  rev INTEGER NOT NULL CHECK(typeof(rev)='integer' AND rev BETWEEN 1 AND 2147483647),
  op TEXT NOT NULL CHECK(op IN ('save','show','hide','erase')),
  notes TEXT CHECK(notes IS NULL OR (length(notes)=16 AND length(CAST(notes AS BLOB))=16
    AND notes NOT GLOB '*[^0-8]*' AND notes GLOB '*[1-8]*')),
  tone TEXT CHECK(tone IS NULL OR tone IN ('reed','bell','pluck')),
  bpm INTEGER CHECK(bpm IS NULL OR bpm IN (72,84,96,108,120,144)),
  world_ms INTEGER NOT NULL CHECK(typeof(world_ms)='integer' AND world_ms>=0),
  edits INTEGER NOT NULL CHECK(typeof(edits)='integer' AND edits BETWEEN 0 AND 32),
  shows INTEGER NOT NULL CHECK(typeof(shows)='integer' AND shows BETWEEN 0 AND 4),
  CHECK((op='erase' AND notes IS NULL AND tone IS NULL AND bpm IS NULL)
    OR (op<>'erase' AND notes IS NOT NULL AND tone IS NOT NULL AND bpm IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS xile_music_live ON xile_music_scores(world_ms DESC,owner) WHERE op='show';
CREATE TRIGGER IF NOT EXISTS xile_music_first BEFORE INSERT ON xile_music_scores
WHEN NEW.rev<>1 OR NEW.op<>'save' OR NEW.edits<>1 OR NEW.shows<>0
  OR NOT EXISTS(SELECT 1 FROM xile_world_now WHERE world_ms=NEW.world_ms)
BEGIN
  SELECT RAISE(ABORT,'invalid first score');
END;
CREATE TRIGGER IF NOT EXISTS xile_music_next BEFORE UPDATE ON xile_music_scores
WHEN NEW.owner<>OLD.owner OR NEW.rev<>OLD.rev+1 OR NEW.world_ms<OLD.world_ms
  OR NOT EXISTS(SELECT 1 FROM xile_world_now WHERE world_ms=NEW.world_ms)
  OR NEW.edits<>(CASE WHEN (NEW.world_ms+28800000)/86400000=(OLD.world_ms+28800000)/86400000 THEN OLD.edits ELSE 0 END)+(NEW.op='save')
  OR NEW.shows<>(CASE WHEN (NEW.world_ms+28800000)/86400000=(OLD.world_ms+28800000)/86400000 THEN OLD.shows ELSE 0 END)+(NEW.op='show')
  OR NOT ((NEW.op='save' AND OLD.op<>'show')
    OR (NEW.op='erase' AND OLD.op IN ('save','hide'))
    OR (NEW.notes IS OLD.notes AND NEW.tone IS OLD.tone AND NEW.bpm IS OLD.bpm AND
        ((NEW.op='show' AND OLD.op IN ('save','hide')) OR (NEW.op='hide' AND OLD.op='show'))))
BEGIN
  SELECT RAISE(ABORT,'invalid score change');
END;
CREATE TRIGGER IF NOT EXISTS xile_music_init_floor AFTER INSERT ON xile_music_scores
BEGIN
  UPDATE xile_world_floor SET (server_ms,day_index)=(SELECT server_ms,day_index FROM xile_world_now) WHERE singleton=1;
END;
CREATE TRIGGER IF NOT EXISTS xile_music_update_floor AFTER UPDATE ON xile_music_scores
BEGIN
  UPDATE xile_world_floor SET (server_ms,day_index)=(SELECT server_ms,day_index FROM xile_world_now) WHERE singleton=1;
END;
