CREATE TABLE IF NOT EXISTS arena_home_lots(
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 zone TEXT NOT NULL CHECK(zone='arena'),
 price INTEGER NOT NULL CHECK(price=120),
 acquired_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS arena_store_visits(
 visit_hash TEXT PRIMARY KEY,
 session_hash TEXT NOT NULL REFERENCES sessions(token_hash) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS arena_store_expiration ON arena_store_visits(expires_at);
