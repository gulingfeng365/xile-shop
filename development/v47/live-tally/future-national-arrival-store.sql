
CREATE TABLE IF NOT EXISTS xile_private_arrival_part (
 election_id TEXT NOT NULL, plan_root TEXT NOT NULL, crosswalk_root TEXT NOT NULL, part INTEGER NOT NULL,
 clock TEXT NOT NULL CHECK(clock='wall'), committed_members INTEGER NOT NULL CHECK(committed_members BETWEEN 0 AND 50000),
 evidence_digest TEXT NOT NULL CHECK(length(evidence_digest)=64),
 PRIMARY KEY(election_id,plan_root,crosswalk_root,part)
) STRICT,WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_private_arrival_station (
 election_id TEXT NOT NULL,plan_root TEXT NOT NULL,crosswalk_root TEXT NOT NULL,part INTEGER NOT NULL,station TEXT NOT NULL,
 frontier TEXT NOT NULL CHECK(json_valid(frontier) AND json_type(frontier)='object'),
 PRIMARY KEY(election_id,plan_root,crosswalk_root,part,station),
 FOREIGN KEY(election_id,plan_root,crosswalk_root,part) REFERENCES xile_private_arrival_part(election_id,plan_root,crosswalk_root,part)
) STRICT,WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_private_arrival_part_frozen BEFORE UPDATE ON xile_private_arrival_part BEGIN SELECT RAISE(ABORT,'arrival part immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_private_arrival_station_frozen BEFORE UPDATE ON xile_private_arrival_station BEGIN SELECT RAISE(ABORT,'arrival station immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_private_arrival_part_nodelete BEFORE DELETE ON xile_private_arrival_part BEGIN SELECT RAISE(ABORT,'arrival part immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_private_arrival_station_nodelete BEFORE DELETE ON xile_private_arrival_station BEGIN SELECT RAISE(ABORT,'arrival station immutable'); END;
