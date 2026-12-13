CREATE TABLE IF NOT EXISTS player_avatars(
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 top TEXT NOT NULL CHECK(top IN ('teal','blue','amber','violet','slate')),
 skin TEXT NOT NULL CHECK(skin IN ('light','warm','deep')),
 accessory TEXT NOT NULL CHECK(accessory IN ('none','cap','satchel')),
 revision INTEGER NOT NULL CHECK(revision>=1),
 updated_at TEXT NOT NULL
);
