-- Aggregate macro input queue for the account D1.
--
-- Checkout writes one de-duplicated sale event after the formal order and
-- currency records are accepted. The queue contains no user id, wallet
-- balance, session token, or other identity data. A scheduler can later read
-- the event and apply it to the separate macro/world D1.

CREATE TABLE IF NOT EXISTS xile_macro_input_queue (
  event_id TEXT PRIMARY KEY CHECK (length(event_id) BETWEEN 1 AND 160),
  kind TEXT NOT NULL CHECK (kind IN ('sale', 'wage', 'investment', 'tax', 'transfer', 'import', 'export')),
  amount INTEGER NOT NULL CHECK (typeof(amount) = 'integer' AND amount > 0),
  industry TEXT CHECK (industry IS NULL OR length(industry) BETWEEN 1 AND 80),
  region_id TEXT CHECK (region_id IS NULL OR length(region_id) BETWEEN 1 AND 80),
  world_ms INTEGER CHECK (world_ms IS NULL OR (typeof(world_ms) = 'integer' AND world_ms >= 0 AND world_ms <= 253402271999999)),
  source TEXT NOT NULL CHECK (length(source) BETWEEN 1 AND 80),
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'applied')),
  applied_period TEXT,
  applied_at TEXT
);
CREATE INDEX IF NOT EXISTS xile_macro_input_queue_pending
  ON xile_macro_input_queue(status, world_ms, created_at);
