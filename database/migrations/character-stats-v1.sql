-- An additive profile for the current playable account character. No balance or avatar writes.
CREATE TABLE IF NOT EXISTS xile_character_stats_v1 (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 fitness INTEGER NOT NULL CHECK(typeof(fitness)='integer' AND fitness BETWEEN 2 AND 10),
 agility INTEGER NOT NULL CHECK(typeof(agility)='integer' AND agility BETWEEN 2 AND 10),
 learning INTEGER NOT NULL CHECK(typeof(learning)='integer' AND learning BETWEEN 2 AND 10),
 craft INTEGER NOT NULL CHECK(typeof(craft)='integer' AND craft BETWEEN 2 AND 10),
 social INTEGER NOT NULL CHECK(typeof(social)='integer' AND social BETWEEN 2 AND 10),
 presence INTEGER NOT NULL CHECK(typeof(presence)='integer' AND presence BETWEEN 2 AND 10),
 revision INTEGER NOT NULL CHECK(typeof(revision)='integer' AND revision >= 1),
 updated_at TEXT NOT NULL,
 CHECK(fitness+agility+learning+craft+social+presence=36)
);
