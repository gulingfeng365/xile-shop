-- XILE_WORLD_DB, after the shared world clock. Sparse personal action journal.
-- Business sources remain read-only. No raw prompts, session tokens or names.
CREATE TABLE IF NOT EXISTS xile_day_planner (
  actor TEXT NOT NULL CHECK(length(actor)=64),
  rev INTEGER NOT NULL CHECK(typeof(rev)='integer' AND rev>0),
  nonce TEXT NOT NULL CHECK(length(nonce)=36),
  digest TEXT NOT NULL CHECK(length(digest)=64),
  op TEXT NOT NULL CHECK(op IN('create','reorder','pause','resume','verify','skip')),
  mode TEXT NOT NULL CHECK(mode IN('active','paused','closed')),
  started INTEGER NOT NULL CHECK(typeof(started)='integer' AND started>=0),
  event_ms INTEGER NOT NULL CHECK(typeof(event_ms)='integer' AND event_ms>=started),
  remaining TEXT NOT NULL CHECK(json_valid(remaining) AND json_array_length(remaining) BETWEEN 0 AND 5),
  processed TEXT NOT NULL CHECK(json_valid(processed) AND json_array_length(processed) BETWEEN 0 AND 5),
  PRIMARY KEY(actor,rev),
  UNIQUE(actor,nonce),
  CHECK((mode='closed')=(json_array_length(remaining)=0)),
  CHECK(json_array_length(remaining)+json_array_length(processed) BETWEEN 1 AND 5)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_day_planner_freq ON xile_day_planner(actor,event_ms DESC);
CREATE INDEX IF NOT EXISTS xile_day_planner_finished ON xile_day_planner(actor,rev DESC) WHERE mode='closed';
CREATE TRIGGER IF NOT EXISTS xile_day_planner_floor
AFTER INSERT ON xile_day_planner
BEGIN
 UPDATE xile_world_floor SET (server_ms,day_index)=(SELECT server_ms,day_index FROM xile_world_now) WHERE singleton=1;
END;
