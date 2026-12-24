-- Explicit isolated SIM D1 only. No fare or financial write.
CREATE TABLE isolated_board_observations(
 observation TEXT PRIMARY KEY,domain TEXT NOT NULL,uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,
 epoch TEXT NOT NULL,topology TEXT NOT NULL,revision INTEGER NOT NULL,world_version INTEGER NOT NULL,
 foot_receipt TEXT NOT NULL,foot_seq INTEGER NOT NULL,route TEXT NOT NULL,vehicle TEXT NOT NULL,cycle INTEGER NOT NULL,
 pose TEXT NOT NULL CHECK(json_valid(pose)),motion_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL,
 sample_id TEXT NOT NULL UNIQUE,sampled_server_ms INTEGER NOT NULL,committed_server_ms INTEGER NOT NULL,
 CHECK(committed_server_ms BETWEEN sampled_server_ms AND sampled_server_ms+100)
) STRICT;
CREATE TABLE isolated_independent_board_receipts(
 lease_id TEXT PRIMARY KEY,boarding_receipt TEXT NOT NULL UNIQUE,domain TEXT NOT NULL,uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,
 epoch TEXT NOT NULL,topology TEXT NOT NULL,revision INTEGER NOT NULL,world_version INTEGER NOT NULL,
 foot_receipt TEXT NOT NULL UNIQUE,seq INTEGER NOT NULL,route TEXT NOT NULL,vehicle TEXT NOT NULL,cycle INTEGER NOT NULL,seat TEXT NOT NULL,
 from_stop TEXT NOT NULL,to_stop TEXT NOT NULL,arrival_phase REAL NOT NULL,curb_x INTEGER NOT NULL,curb_y INTEGER NOT NULL,
 first_observation TEXT NOT NULL UNIQUE REFERENCES isolated_board_observations(observation),
 frame TEXT NOT NULL UNIQUE,surface TEXT NOT NULL UNIQUE,ground_revision INTEGER NOT NULL,
 frame_body TEXT NOT NULL CHECK(json_valid(frame_body)),surface_body TEXT NOT NULL CHECK(json_valid(surface_body)),
 motion_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL,sample_id TEXT NOT NULL UNIQUE,
 sampled_server_ms INTEGER NOT NULL,committed_server_ms INTEGER NOT NULL,
 CHECK(committed_server_ms BETWEEN sampled_server_ms AND sampled_server_ms+100)
) STRICT;
CREATE TRIGGER isolated_independent_board_publish AFTER INSERT ON isolated_independent_board_receipts BEGIN
 -- Existing scene/seat trigger contracts remain authoritative. Commit the
 -- actual second observed frame and its seat inventory inside this same
 -- physical receipt, never through a separate expiring RPC.
 INSERT INTO world63_bus_surfaces VALUES(NEW.epoch,NEW.vehicle,NEW.revision,NEW.world_version,NEW.motion_ms,
 NEW.sampled_server_ms,NEW.surface,NEW.surface_body)
 ON CONFLICT(world_epoch,vehicle_id) DO UPDATE SET revision=excluded.revision,world_version=excluded.world_version,
 motion_ms=excluded.motion_ms,surface_version=excluded.surface_version,token=excluded.token,body=excluded.body
 WHERE world63_bus_surfaces.motion_ms<excluded.motion_ms;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'independent-surface-race') END;
 INSERT INTO world63_bus_vehicle_frames VALUES(NEW.epoch,NEW.vehicle,NEW.revision,NEW.world_version,NEW.world_ms,NEW.motion_ms,
 NEW.sampled_server_ms,NEW.ground_revision,NEW.frame,NEW.frame_body)
 ON CONFLICT(world_epoch,vehicle_id) DO UPDATE SET revision=excluded.revision,world_version=excluded.world_version,
 world_ms=excluded.world_ms,motion_ms=excluded.motion_ms,surface_version=excluded.surface_version,
 ground_revision=excluded.ground_revision,capture_id=excluded.capture_id,body=excluded.body
 WHERE world63_bus_vehicle_frames.motion_ms<excluded.motion_ms;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'independent-frame-race') END;
 INSERT INTO world63_confirmed_bus_rides(lease_id,boarding_receipt,foot_receipt,clock_revision,uid,cid,generation,world_epoch,
 topology_version,geometry_digest,route_key,vehicle_id,seat_id,cycle,from_stop,to_stop,boarded_world_ms,boarded_motion_ms,
 arrival_phase,curb_x,curb_y)
 SELECT NEW.lease_id,NEW.boarding_receipt,NEW.foot_receipt,NEW.revision,NEW.uid,NEW.cid,NEW.generation,NEW.epoch,
 'apricot-city-v2/verified-frame/1',NEW.topology,NEW.route,NEW.vehicle,NEW.seat,NEW.cycle,NEW.from_stop,NEW.to_stop,
 NEW.world_ms,NEW.motion_ms,NEW.arrival_phase,NEW.curb_x,NEW.curb_y
 FROM world63_bus_motion m JOIN world63_bus_wait q ON q.receipt=m.receipt
 WHERE m.uid=NEW.uid AND m.cid=NEW.cid AND m.generation=NEW.generation AND m.world_epoch=NEW.epoch
 AND m.receipt=NEW.foot_receipt AND m.seq+1=NEW.seq AND m.lease IS NULL AND q.route=NEW.route;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'independent-wait-race') END;
END;
CREATE TRIGGER isolated_board_receipt_update BEFORE UPDATE ON isolated_independent_board_receipts
BEGIN SELECT RAISE(ABORT,'immutable-independent-board'); END;
CREATE TRIGGER isolated_board_receipt_delete BEFORE DELETE ON isolated_independent_board_receipts
BEGIN SELECT RAISE(ABORT,'immutable-independent-board'); END;
CREATE TRIGGER isolated_board_observation_update BEFORE UPDATE ON isolated_board_observations
BEGIN SELECT RAISE(ABORT,'immutable-independent-observation'); END;
CREATE TRIGGER isolated_board_observation_delete BEFORE DELETE ON isolated_board_observations
BEGIN SELECT RAISE(ABORT,'immutable-independent-observation'); END;
