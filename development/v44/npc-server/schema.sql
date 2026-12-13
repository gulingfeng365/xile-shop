-- M44 only, additive to XILE_WORLD_DB after world-clock.sql.
-- One row = one committed semantic turn, its receipt and the resulting state.
-- No plaintext input, reply, contact details, account id, session, or raw request ID.
CREATE TABLE IF NOT EXISTS xile_npc_turns (
  actor_key TEXT NOT NULL CHECK(length(actor_key)=64 AND actor_key NOT GLOB '*[^a-f0-9]*'),
  request_key TEXT NOT NULL CHECK(length(request_key)=64 AND request_key NOT GLOB '*[^a-f0-9]*'),
  verifier TEXT NOT NULL CHECK(length(verifier)=64 AND verifier NOT GLOB '*[^a-f0-9]*'),
  npc_uid TEXT NOT NULL CHECK(npc_uid IN ('NPC-148','NPC-150','NPC-001')),
  turn INTEGER NOT NULL CHECK(typeof(turn)='integer' AND turn>0),
  world_ms INTEGER NOT NULL CHECK(typeof(world_ms)='integer' AND world_ms BETWEEN 0 AND 253402271999999),
  server_ms INTEGER NOT NULL CHECK(typeof(server_ms)='integer' AND server_ms BETWEEN 0 AND 253402271999999),
  intent TEXT NOT NULL CHECK(length(intent) BETWEEN 1 AND 40 AND intent NOT GLOB '*[^a-z0-9_-]*'),
  topic TEXT CHECK(topic IS NULL OR (length(topic) BETWEEN 1 AND 40 AND topic NOT GLOB '*[^a-z0-9_-]*')),
  affinity INTEGER NOT NULL CHECK(typeof(affinity)='integer' AND affinity BETWEEN 0 AND 100),
  policy INTEGER NOT NULL DEFAULT 1 CHECK(policy=1),
  PRIMARY KEY(actor_key,request_key),
  UNIQUE(actor_key,npc_uid,turn)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_npc_recent ON xile_npc_turns(actor_key,server_ms DESC);
