CREATE TABLE IF NOT EXISTS player_homes(
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 home_name TEXT NOT NULL CHECK(length(home_name) BETWEEN 1 AND 32),
 family_json TEXT NOT NULL CHECK(json_valid(family_json)),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 updated_at TEXT NOT NULL
);
