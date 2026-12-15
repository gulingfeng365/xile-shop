CREATE TABLE IF NOT EXISTS xile_avatar_appearance_v2 (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  appearance_json TEXT NOT NULL CHECK(json_valid(appearance_json) AND json_type(appearance_json)='object'),
  revision INTEGER NOT NULL CHECK(revision >= 1),
  updated_at TEXT NOT NULL
);
