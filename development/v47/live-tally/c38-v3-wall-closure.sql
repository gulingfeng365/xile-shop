
CREATE TABLE IF NOT EXISTS xile_c38_v3_wall_close(
 election_id TEXT PRIMARY KEY NOT NULL,
 key_id TEXT NOT NULL,
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64),
 closed_at_utc_ms INTEGER NOT NULL CHECK(closed_at_utc_ms>=1767225600000),
 online_seal_root TEXT NOT NULL CHECK(length(online_seal_root)=64),
 attendance_root TEXT NOT NULL CHECK(length(attendance_root)=64),
 signature TEXT NOT NULL CHECK(length(signature)=128),
 closure_seal_root TEXT NOT NULL UNIQUE CHECK(length(closure_seal_root)=64)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_wall_close_dbclock BEFORE INSERT ON xile_c38_v3_wall_close WHEN NEW.closed_at_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER)
BEGIN SELECT RAISE(ABORT,'wall closure observation is in the future'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_wall_close_immutable BEFORE UPDATE ON xile_c38_v3_wall_close
BEGIN SELECT RAISE(ABORT,'wall closure seal immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_wall_close_nodelete BEFORE DELETE ON xile_c38_v3_wall_close
BEGIN SELECT RAISE(ABORT,'wall closure seal immutable'); END;
