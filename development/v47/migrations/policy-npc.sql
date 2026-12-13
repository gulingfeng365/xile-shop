-- Candidate XILE_WORLD_DB only. Never connected to the formal ballot database.
CREATE TABLE IF NOT EXISTS xile_policy_trials(
  id TEXT PRIMARY KEY CHECK(length(id)=36),
  owner TEXT NOT NULL CHECK(length(owner)=64),
  request_key TEXT NOT NULL UNIQUE CHECK(length(request_key)=64),
  proof TEXT NOT NULL CHECK(length(proof)=64),
  source_digest TEXT NOT NULL CHECK(length(source_digest)=64),
  model TEXT NOT NULL CHECK(model='xile-policy-cn-1'),
  frozen_vector TEXT NOT NULL CHECK(json_valid(frozen_vector) AND length(frozen_vector)<300),
  n INTEGER NOT NULL CHECK(n BETWEEN 25 AND 25000),
  seed INTEGER NOT NULL CHECK(seed BETWEEN 0 AND 4294967295),
  simulated TEXT NOT NULL CHECK(json_valid(simulated) AND length(simulated)<2500),
  world_ms INTEGER NOT NULL,
  server_ms INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_policy_recent ON xile_policy_trials(owner,server_ms DESC,id);
