-- Dedicated isolated SIM D1 only. No fares, other users, or historical
-- synthetic arrivals. A new actual stopped sample consumes one exact lease.
CREATE TABLE isolated_arrival_observations(
 observation TEXT PRIMARY KEY,lease_id TEXT NOT NULL REFERENCES isolated_independent_board_receipts(lease_id),
 seat TEXT NOT NULL,vehicle TEXT NOT NULL,cycle INTEGER NOT NULL,route TEXT NOT NULL,pose TEXT NOT NULL CHECK(json_valid(pose)),
 motion_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL,sample_id TEXT NOT NULL UNIQUE,
 sampled_server_ms INTEGER NOT NULL,committed_server_ms INTEGER NOT NULL,
 CHECK(committed_server_ms BETWEEN sampled_server_ms AND sampled_server_ms+100)
) STRICT;
CREATE TABLE isolated_independent_arrival_receipts(
 lease_id TEXT PRIMARY KEY REFERENCES isolated_independent_board_receipts(lease_id),boarding_receipt TEXT NOT NULL UNIQUE,
 seat TEXT NOT NULL,vehicle TEXT NOT NULL,cycle INTEGER NOT NULL,route TEXT NOT NULL,seq INTEGER NOT NULL,
 x INTEGER NOT NULL,y INTEGER NOT NULL,ground_revision INTEGER NOT NULL,
 first_observation TEXT NOT NULL UNIQUE REFERENCES isolated_arrival_observations(observation),
 frame TEXT NOT NULL UNIQUE,surface TEXT NOT NULL UNIQUE,
 frame_body TEXT NOT NULL CHECK(json_valid(frame_body)),surface_body TEXT NOT NULL CHECK(json_valid(surface_body)),
 motion_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL,sample_id TEXT NOT NULL UNIQUE,
 sampled_server_ms INTEGER NOT NULL,committed_server_ms INTEGER NOT NULL,
 CHECK(committed_server_ms BETWEEN sampled_server_ms AND sampled_server_ms+100)
) STRICT;
CREATE TRIGGER isolated_independent_arrival_publish AFTER INSERT ON isolated_independent_arrival_receipts BEGIN
 INSERT INTO world63_bus_surfaces
 SELECT b.epoch,NEW.vehicle,b.revision,b.world_version,NEW.motion_ms,NEW.sampled_server_ms,NEW.surface,NEW.surface_body
 FROM isolated_independent_board_receipts b WHERE b.lease_id=NEW.lease_id
 ON CONFLICT(world_epoch,vehicle_id) DO UPDATE SET revision=excluded.revision,world_version=excluded.world_version,
 motion_ms=excluded.motion_ms,surface_version=excluded.surface_version,token=excluded.token,body=excluded.body
 WHERE world63_bus_surfaces.motion_ms<excluded.motion_ms;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'independent-arrival-surface-race') END;
 INSERT INTO world63_bus_vehicle_frames
 SELECT b.epoch,NEW.vehicle,b.revision,b.world_version,NEW.world_ms,NEW.motion_ms,NEW.sampled_server_ms,NEW.ground_revision,NEW.frame,NEW.frame_body
 FROM isolated_independent_board_receipts b WHERE b.lease_id=NEW.lease_id
 ON CONFLICT(world_epoch,vehicle_id) DO UPDATE SET revision=excluded.revision,world_version=excluded.world_version,
 world_ms=excluded.world_ms,motion_ms=excluded.motion_ms,surface_version=excluded.surface_version,
 ground_revision=excluded.ground_revision,capture_id=excluded.capture_id,body=excluded.body
 WHERE world63_bus_vehicle_frames.motion_ms<excluded.motion_ms;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'independent-arrival-frame-race') END;
 -- The existing frame trigger handles the original cycle. The same vehicle
 -- returning on a later cycle still needs this actual NEW observation.
 INSERT INTO world63_bus_arrival_windows
 VALUES(NEW.lease_id,NEW.frame,NEW.surface,NEW.motion_ms,NEW.world_ms,NEW.ground_revision)
 ON CONFLICT(lease_id) DO NOTHING;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM world63_bus_arrival_windows
  WHERE lease_id=NEW.lease_id AND frame=NEW.frame AND surface=NEW.surface AND opened_motion_ms=NEW.motion_ms)
 THEN RAISE(ABORT,'independent-arrival-window-conflict') END;
 UPDATE world63_confirmed_bus_rides SET delivered_motion_ms=NEW.motion_ms,delivered_world_ms=NEW.world_ms
 WHERE lease_id=NEW.lease_id AND boarding_receipt=NEW.boarding_receipt AND delivered_motion_ms IS NULL
 AND seat_id=NEW.seat AND vehicle_id=NEW.vehicle AND curb_x=NEW.x AND curb_y=NEW.y
 AND EXISTS(SELECT 1 FROM world63_bus_motion m WHERE m.lease=NEW.lease_id AND m.receipt=NEW.boarding_receipt AND m.seq+1=NEW.seq);
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'independent-arrival-seat-race') END;
END;
CREATE TRIGGER isolated_arrival_receipt_update BEFORE UPDATE ON isolated_independent_arrival_receipts
BEGIN SELECT RAISE(ABORT,'immutable-independent-arrival'); END;
CREATE TRIGGER isolated_arrival_receipt_delete BEFORE DELETE ON isolated_independent_arrival_receipts
BEGIN SELECT RAISE(ABORT,'immutable-independent-arrival'); END;
CREATE TRIGGER isolated_arrival_observation_update BEFORE UPDATE ON isolated_arrival_observations
BEGIN SELECT RAISE(ABORT,'immutable-independent-arrival-observation'); END;
CREATE TRIGGER isolated_arrival_observation_delete BEFORE DELETE ON isolated_arrival_observations
BEGIN SELECT RAISE(ABORT,'immutable-independent-arrival-observation'); END;
