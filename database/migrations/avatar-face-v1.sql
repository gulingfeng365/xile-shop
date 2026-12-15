CREATE TABLE IF NOT EXISTS player_avatar_faces (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 face_json TEXT NOT NULL CHECK(json_valid(face_json) AND json_type(face_json)='object'),
 revision INTEGER NOT NULL CHECK(revision>=1),
 updated_at TEXT NOT NULL
);
