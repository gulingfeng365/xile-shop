-- R50 SQLite fixture; reads the R49 paid title and stock tables.
-- No production mount, no prices, no inventory or parking bays are seeded here.
CREATE TABLE world63_bike_fixture_bays (
 bay_id TEXT PRIMARY KEY NOT NULL, x INTEGER NOT NULL, y INTEGER NOT NULL,
 heading REAL NOT NULL, UNIQUE(x,y)
);
CREATE TABLE world63_bike_fixture_usage (
 unit_id TEXT PRIMARY KEY NOT NULL REFERENCES world63_bike_fixture_titles(unit_id),
 epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL,
 rev INTEGER NOT NULL CHECK(rev>0),
 status TEXT NOT NULL CHECK(status IN ('parked','riding','awaiting-scene')),
 bay_id TEXT, x INTEGER, y INTEGER, heading REAL,
 owner_uid TEXT, cid TEXT, generation INTEGER, session_hash TEXT, expires_ms INTEGER,
 last_motion INTEGER NOT NULL,
 CHECK(
  (status='parked' AND bay_id IS NOT NULL AND x IS NOT NULL AND y IS NOT NULL AND heading IS NOT NULL
    AND owner_uid IS NULL AND cid IS NULL AND generation IS NULL AND session_hash IS NULL AND expires_ms IS NULL)
  OR (status='riding' AND bay_id IS NULL AND x IS NULL AND y IS NULL AND heading IS NULL
    AND owner_uid IS NOT NULL AND cid IS NOT NULL AND generation IS NOT NULL AND session_hash IS NOT NULL AND expires_ms IS NOT NULL)
  OR (status='awaiting-scene' AND bay_id IS NULL AND x IS NULL AND y IS NULL AND heading IS NULL
    AND owner_uid IS NULL AND cid IS NULL AND generation IS NULL AND session_hash IS NULL AND expires_ms IS NULL)
 )
);
CREATE UNIQUE INDEX world63_bike_fixture_one_at_bay ON world63_bike_fixture_usage(bay_id) WHERE status='parked';
CREATE UNIQUE INDEX world63_bike_fixture_one_for_actor ON world63_bike_fixture_usage(owner_uid) WHERE status='riding';
CREATE TABLE world63_bike_fixture_used_frames (
 unit_id TEXT NOT NULL REFERENCES world63_bike_fixture_usage(unit_id), event_id TEXT NOT NULL,
 PRIMARY KEY(unit_id,event_id)
);
