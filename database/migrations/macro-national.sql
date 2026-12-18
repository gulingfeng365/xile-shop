-- Xile macro-national persistence, additive and isolated from accounts/currency authority.
-- The simulation writes aggregate fictional state only. Apply after the world clock
-- migration. Re-applying this migration is safe and never resets a snapshot.

CREATE TABLE IF NOT EXISTS xile_macro_state (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
  last_period_key TEXT NOT NULL CHECK (length(last_period_key) BETWEEN 4 AND 32),
  last_world_ms INTEGER NOT NULL CHECK (typeof(last_world_ms) = 'integer' AND last_world_ms >= 0 AND last_world_ms <= 253402271999999),
  revision INTEGER NOT NULL CHECK (typeof(revision) = 'integer' AND revision >= 0),
  state_json TEXT NOT NULL CHECK (json_valid(state_json)),
  state_hash TEXT NOT NULL CHECK (length(state_hash) BETWEEN 8 AND 128),
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS xile_macro_period_receipts (
  period_key TEXT PRIMARY KEY CHECK (length(period_key) BETWEEN 4 AND 32),
  world_ms INTEGER NOT NULL CHECK (typeof(world_ms) = 'integer' AND world_ms >= 0 AND world_ms <= 253402271999999),
  input_hash TEXT NOT NULL CHECK (length(input_hash) BETWEEN 8 AND 128),
  output_hash TEXT NOT NULL CHECK (length(output_hash) BETWEEN 8 AND 128),
  state_revision INTEGER NOT NULL CHECK (typeof(state_revision) = 'integer' AND state_revision >= 0),
  status TEXT NOT NULL CHECK (status IN ('applied', 'replayed')),
  created_at TEXT NOT NULL,
  UNIQUE(period_key, input_hash)
);
CREATE INDEX IF NOT EXISTS xile_macro_period_receipts_world_ms ON xile_macro_period_receipts(world_ms DESC);

CREATE TABLE IF NOT EXISTS xile_macro_history (
  period_key TEXT PRIMARY KEY CHECK (length(period_key) BETWEEN 4 AND 32),
  frequency TEXT NOT NULL CHECK (frequency IN ('month', 'quarter', 'year')),
  world_ms INTEGER NOT NULL CHECK (typeof(world_ms) = 'integer' AND world_ms >= 0 AND world_ms <= 253402271999999),
  state_revision INTEGER NOT NULL CHECK (typeof(state_revision) = 'integer' AND state_revision >= 0),
  state_hash TEXT NOT NULL CHECK (length(state_hash) BETWEEN 8 AND 128),
  report_json TEXT NOT NULL CHECK (json_valid(report_json)),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS xile_macro_history_frequency_world_ms ON xile_macro_history(frequency, world_ms DESC);

CREATE TABLE IF NOT EXISTS xile_macro_events (
  event_id TEXT PRIMARY KEY CHECK (length(event_id) BETWEEN 1 AND 160),
  period_key TEXT NOT NULL REFERENCES xile_macro_period_receipts(period_key) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (length(kind) BETWEEN 1 AND 80),
  region_id TEXT,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS xile_macro_events_period ON xile_macro_events(period_key, event_id);

CREATE TABLE IF NOT EXISTS xile_macro_ledger (
  entry_id TEXT PRIMARY KEY CHECK (length(entry_id) BETWEEN 1 AND 160),
  period_key TEXT NOT NULL REFERENCES xile_macro_period_receipts(period_key) ON DELETE CASCADE,
  account TEXT NOT NULL CHECK (length(account) BETWEEN 1 AND 120),
  amount INTEGER NOT NULL,
  source TEXT NOT NULL CHECK (length(source) BETWEEN 1 AND 160),
  payload_json TEXT CHECK (payload_json IS NULL OR json_valid(payload_json)),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS xile_macro_ledger_period ON xile_macro_ledger(period_key, entry_id);

-- This view is intentionally aggregate. It never exposes player identity, wallet
-- balances, or political voting records.
CREATE VIEW IF NOT EXISTS xile_macro_current AS
SELECT singleton, schema_version, last_period_key, last_world_ms, revision, state_json, state_hash, updated_at
FROM xile_macro_state WHERE singleton = 1;
