CREATE TABLE IF NOT EXISTS xile_stocking_practice_v1 (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 revision INTEGER NOT NULL CHECK(typeof(revision)='integer' AND revision>0),
 state_json TEXT NOT NULL CHECK(json_valid(state_json) AND json_type(state_json)='object'),
 updated_at TEXT NOT NULL
);
