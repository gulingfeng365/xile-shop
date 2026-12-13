-- XILE_WORLD_DB only. Public service display hours, not currency or parliamentary appropriations.
CREATE TABLE IF NOT EXISTS xile_board_events (
  actor TEXT NOT NULL CHECK(length(actor)=64),
  nonce TEXT NOT NULL CHECK(length(nonce)=64),
  proof TEXT NOT NULL CHECK(length(proof)=64),
  proposal TEXT NOT NULL CHECK(length(proposal)=36),
  op TEXT NOT NULL CHECK(op IN ('submit','withdraw','approve','decline')),
  service TEXT NOT NULL CHECK(service IN ('transit','calendar','jobs')),
  hours INTEGER NOT NULL CHECK(hours BETWEEN 1 AND 3),
  slots INTEGER NOT NULL CHECK(slots BETWEEN 1 AND 2),
  comment TEXT,
  day INTEGER NOT NULL CHECK(day=(world_ms+28800000)/86400000),
  world_ms INTEGER NOT NULL CHECK(world_ms BETWEEN 0 AND 253402271999999),
  server_ms INTEGER NOT NULL CHECK(server_ms BETWEEN 0 AND 253402271999999),
  PRIMARY KEY(actor,nonce),
  CHECK((op='decline' AND comment IS NOT NULL AND comment IN ('reduce','timing','priority'))
     OR (op<>'decline' AND comment IS NULL))
) STRICT, WITHOUT ROWID;
CREATE UNIQUE INDEX IF NOT EXISTS xile_board_origin ON xile_board_events(proposal) WHERE op='submit';
CREATE UNIQUE INDEX IF NOT EXISTS xile_board_decision ON xile_board_events(proposal) WHERE op<>'submit';
CREATE INDEX IF NOT EXISTS xile_board_day ON xile_board_events(day,op,world_ms DESC);
CREATE INDEX IF NOT EXISTS xile_board_rate ON xile_board_events(actor,server_ms DESC);
CREATE INDEX IF NOT EXISTS xile_board_actor ON xile_board_events(actor,day,op);
