
CREATE TABLE IF NOT EXISTS xile_station_v3_reference_part(
 reference_id TEXT NOT NULL,
 part INTEGER NOT NULL CHECK(part BETWEEN 0 AND 499),
 source_roll_root TEXT NOT NULL CHECK(length(source_roll_root)=64),
 registered INTEGER NOT NULL CHECK(registered BETWEEN 0 AND 50000),
 station_counts TEXT NOT NULL CHECK(json_valid(station_counts) AND json_type(station_counts)='array'),
 projection_digest TEXT NOT NULL CHECK(length(projection_digest)=64),
 prepared_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 PRIMARY KEY(reference_id,part)
) STRICT,WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_station_v3_reference_part_immutable BEFORE UPDATE ON xile_station_v3_reference_part
BEGIN SELECT RAISE(ABORT,'2080 source reference is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_station_v3_reference_part_no_delete BEFORE DELETE ON xile_station_v3_reference_part
BEGIN SELECT RAISE(ABORT,'2080 source reference is immutable'); END;
