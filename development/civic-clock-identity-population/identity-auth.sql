
CREATE TABLE IF NOT EXISTS xile_player_identity_number (
 user_id TEXT PRIMARY KEY NOT NULL,
 number INTEGER NOT NULL UNIQUE CHECK(number BETWEEN 1 AND 9007199254740991),
 sequence_at_assignment INTEGER NOT NULL CHECK(sequence_at_assignment>=1),
 npc_floor_at_assignment INTEGER NOT NULL CHECK(npc_floor_at_assignment>=0),
 assigned_at TEXT NOT NULL
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_player_identity_number_immutable
BEFORE UPDATE ON xile_player_identity_number
BEGIN SELECT RAISE(ABORT,'identity number is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_player_identity_number_no_reuse
BEFORE DELETE ON xile_player_identity_number
BEGIN SELECT RAISE(ABORT,'identity number cannot be recycled'); END;
