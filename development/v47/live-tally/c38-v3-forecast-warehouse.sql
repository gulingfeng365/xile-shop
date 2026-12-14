
CREATE TABLE IF NOT EXISTS xile_c38_v3_station_forecast(
 election_id TEXT NOT NULL,plan_digest TEXT NOT NULL,npc_manifest TEXT NOT NULL,
 station TEXT NOT NULL, receipt TEXT NOT NULL CHECK(length(receipt)=64),
 body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body)='object'),
 PRIMARY KEY(election_id,plan_digest,npc_manifest,station)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_c38_v3_national_timeline(
 election_id TEXT NOT NULL,plan_digest TEXT NOT NULL,npc_manifest TEXT NOT NULL,
 receipt TEXT NOT NULL CHECK(length(receipt)=64),
 body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body)='object'),
 PRIMARY KEY(election_id,plan_digest,npc_manifest)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_c38_v3_cutoff(
 election_id TEXT NOT NULL,plan_digest TEXT NOT NULL,npc_manifest TEXT NOT NULL,
 receipt TEXT NOT NULL CHECK(length(receipt)=64),
 body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body)='object'),
 PRIMARY KEY(election_id,plan_digest,npc_manifest)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_c38_v3_public_station(
 election_id TEXT NOT NULL,plan_digest TEXT NOT NULL,npc_manifest TEXT NOT NULL,
 station TEXT NOT NULL,receipt TEXT NOT NULL CHECK(length(receipt)=64),
 body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body)='object'),
 PRIMARY KEY(election_id,plan_digest,npc_manifest,station)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_station_forecast_lock BEFORE UPDATE ON xile_c38_v3_station_forecast BEGIN SELECT RAISE(ABORT,'V3 tally record is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_station_forecast_nodelete BEFORE DELETE ON xile_c38_v3_station_forecast BEGIN SELECT RAISE(ABORT,'V3 tally record is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_national_timeline_lock BEFORE UPDATE ON xile_c38_v3_national_timeline BEGIN SELECT RAISE(ABORT,'V3 tally record is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_national_timeline_nodelete BEFORE DELETE ON xile_c38_v3_national_timeline BEGIN SELECT RAISE(ABORT,'V3 tally record is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_cutoff_lock BEFORE UPDATE ON xile_c38_v3_cutoff BEGIN SELECT RAISE(ABORT,'V3 tally record is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_cutoff_nodelete BEFORE DELETE ON xile_c38_v3_cutoff BEGIN SELECT RAISE(ABORT,'V3 tally record is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_public_station_lock BEFORE UPDATE ON xile_c38_v3_public_station BEGIN SELECT RAISE(ABORT,'V3 tally record is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_public_station_nodelete BEFORE DELETE ON xile_c38_v3_public_station BEGIN SELECT RAISE(ABORT,'V3 tally record is immutable'); END;