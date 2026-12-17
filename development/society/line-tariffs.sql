-- Separate operator migration. Does not create an operator or activate a route.
CREATE TABLE transit_fare_lines (
 id TEXT PRIMARY KEY,
 name TEXT NOT NULL,
 mode TEXT NOT NULL CHECK(mode IN ('公交','大巴')),
 operator_firm_id TEXT
) STRICT;
CREATE TABLE transit_fare_revisions (
 line_id TEXT NOT NULL REFERENCES transit_fare_lines(id),
 revision INTEGER NOT NULL CHECK(revision>0),
 fare_coins INTEGER NOT NULL CHECK(fare_coins>=0),
 effective_world_ms INTEGER NOT NULL CHECK(effective_world_ms>0),
 changed_by TEXT NOT NULL,
 changed_as TEXT NOT NULL CHECK(changed_as IN ('superadmin','company','company-approved')),
 recorded_at TEXT NOT NULL,
 PRIMARY KEY (line_id,revision)
) STRICT;
CREATE INDEX transit_fare_effective ON transit_fare_revisions(line_id,effective_world_ms DESC,revision DESC);
CREATE TRIGGER transit_fare_no_update BEFORE UPDATE ON transit_fare_revisions
BEGIN SELECT RAISE(ABORT,'Transit fare history is immutable'); END;
CREATE TRIGGER transit_fare_no_delete BEFORE DELETE ON transit_fare_revisions
BEGIN SELECT RAISE(ABORT,'Transit fare history is immutable'); END;
