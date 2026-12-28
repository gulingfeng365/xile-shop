-- Apply only to a dedicated archival D1, never to the game database.
CREATE TABLE IF NOT EXISTS world63_statistics_history_v1 (
  origin_ms INTEGER NOT NULL,
  population TEXT NOT NULL CHECK(population IN ('scheduled','index')),
  grain TEXT NOT NULL CHECK(grain IN ('day','month','year')),
  bucket TEXT NOT NULL,
  world_ms INTEGER NOT NULL CHECK(world_ms>=origin_ms),
  version INTEGER NOT NULL CHECK(version>=1),
  started INTEGER NOT NULL,
  observation TEXT NOT NULL CHECK(json_valid(observation)),
  PRIMARY KEY (origin_ms,population,grain,bucket)
);
