-- Additive storage for large macro snapshots.
-- D1 rows are bounded, while a 296-district state can contain a large
-- accumulated fiscal ledger. The manifest remains in xile_macro_state and
-- the canonical JSON payload is stored in ordered chunks.

CREATE TABLE IF NOT EXISTS xile_macro_state_chunks (
  singleton INTEGER NOT NULL CHECK (singleton = 1),
  chunk_index INTEGER NOT NULL CHECK (typeof(chunk_index) = 'integer' AND chunk_index >= 0),
  chunk_count INTEGER NOT NULL CHECK (typeof(chunk_count) = 'integer' AND chunk_count >= 1),
  chunk_bytes INTEGER NOT NULL CHECK (typeof(chunk_bytes) = 'integer' AND chunk_bytes > 0),
  state_hash TEXT NOT NULL CHECK (length(state_hash) BETWEEN 8 AND 128),
  chunk_text TEXT NOT NULL CHECK (length(chunk_text) > 0),
  PRIMARY KEY (singleton, chunk_index)
);
CREATE INDEX IF NOT EXISTS xile_macro_state_chunks_order
  ON xile_macro_state_chunks(singleton, chunk_index);
