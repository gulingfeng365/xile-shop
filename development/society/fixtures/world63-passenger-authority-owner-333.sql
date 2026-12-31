-- Dormant candidate. Install only after the same authoritative motion owner
-- can verify a real board receipt and atomically commit the destination curb.
CREATE TABLE IF NOT EXISTS world63_confirmed_bus_rides(
 lease_id TEXT PRIMARY KEY,
 boarding_receipt TEXT NOT NULL UNIQUE,
 foot_receipt TEXT UNIQUE, clock_revision INTEGER,
 uid TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 cid TEXT,
 generation INTEGER NOT NULL CHECK(generation>=1),
 world_epoch TEXT NOT NULL,
 topology_version TEXT NOT NULL,
 geometry_digest TEXT NOT NULL CHECK(length(geometry_digest)=64),
 route_key TEXT NOT NULL CHECK(route_key='apricot-north-bus:06' OR route_key GLOB 'apricot-city-v2/[1-8]/*'),
 vehicle_id TEXT NOT NULL CHECK(vehicle_id=route_key OR vehicle_id GLOB 'apricot-city-v2/[1-8]*'),
 seat_id TEXT NOT NULL CHECK(length(seat_id) BETWEEN 1 AND 64),
 cycle INTEGER NOT NULL CHECK(cycle>=0),
 from_stop TEXT NOT NULL,
 to_stop TEXT NOT NULL,
 boarded_world_ms INTEGER NOT NULL CHECK(boarded_world_ms>=0),
 boarded_motion_ms INTEGER NOT NULL CHECK(boarded_motion_ms>=0),
 arrival_phase REAL NOT NULL CHECK(arrival_phase>boarded_motion_ms),
 curb_x INTEGER NOT NULL,
 curb_y INTEGER NOT NULL,
 delivered_world_ms INTEGER,
 delivered_motion_ms INTEGER,
 CHECK(from_stop<>to_stop),
 CHECK((delivered_world_ms IS NULL AND delivered_motion_ms IS NULL) OR
       (delivered_world_ms IS NOT NULL AND delivered_motion_ms IS NOT NULL AND
        delivered_world_ms>=boarded_world_ms AND delivered_motion_ms>=arrival_phase))
);
CREATE UNIQUE INDEX IF NOT EXISTS world63_confirmed_bus_rides_active ON world63_confirmed_bus_rides
 (uid,generation,world_epoch) WHERE delivered_world_ms IS NULL;
-- The sealed topology is proof validation, not part of a physical seat ID.
-- Both directions of the same vehicle cycle share this inventory.
CREATE UNIQUE INDEX IF NOT EXISTS world63_confirmed_bus_seat_active ON world63_confirmed_bus_rides
 (world_epoch,vehicle_id,cycle,seat_id) WHERE delivered_world_ms IS NULL;

-- Private integration schema only. No HTTP handler or production migration.
CREATE TABLE IF NOT EXISTS world63_bus_motion (
 uid TEXT NOT NULL REFERENCES users(id),
 cid TEXT NOT NULL, generation INTEGER NOT NULL CHECK(generation>0), world_epoch TEXT NOT NULL,
 topology TEXT NOT NULL, revision INTEGER NOT NULL, seq INTEGER NOT NULL CHECK(seq>=0),
 receipt TEXT NOT NULL UNIQUE, world_ms INTEGER NOT NULL, motion_ms INTEGER NOT NULL,
 x INTEGER, y INTEGER, lease TEXT UNIQUE REFERENCES world63_confirmed_bus_rides(lease_id),
 PRIMARY KEY(uid,cid,generation,world_epoch),
 CHECK((lease IS NULL AND x IS NOT NULL AND y IS NOT NULL) OR
       (lease IS NOT NULL AND x IS NULL AND y IS NULL))
);
-- The same SQL statement claims the seat and retires precisely the last step.
CREATE TRIGGER IF NOT EXISTS world63_bus_board AFTER INSERT ON world63_confirmed_bus_rides
WHEN NEW.foot_receipt IS NOT NULL BEGIN
 UPDATE world63_bus_motion SET x=NULL,y=NULL,lease=NEW.lease_id,seq=seq+1,
  receipt=NEW.boarding_receipt,world_ms=NEW.boarded_world_ms,motion_ms=NEW.boarded_motion_ms
 WHERE uid=NEW.uid AND cid=NEW.cid AND generation=NEW.generation AND world_epoch=NEW.world_epoch
  AND lease IS NULL AND receipt=NEW.foot_receipt AND revision=NEW.clock_revision
  AND topology=NEW.geometry_digest AND motion_ms<=NEW.boarded_motion_ms AND world_ms<=NEW.boarded_world_ms;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'stale-foot') END;
END;
CREATE TRIGGER IF NOT EXISTS world63_bus_exit AFTER UPDATE OF delivered_motion_ms ON world63_confirmed_bus_rides
WHEN OLD.foot_receipt IS NOT NULL AND OLD.delivered_motion_ms IS NULL AND NEW.delivered_motion_ms IS NOT NULL BEGIN
 UPDATE world63_bus_motion SET x=OLD.curb_x,y=OLD.curb_y,lease=NULL,seq=seq+1,
  receipt='exit:'||OLD.lease_id,world_ms=NEW.delivered_world_ms,motion_ms=NEW.delivered_motion_ms
 WHERE uid=OLD.uid AND cid=OLD.cid AND generation=OLD.generation AND world_epoch=OLD.world_epoch
  AND lease=OLD.lease_id AND topology=OLD.geometry_digest AND receipt=OLD.boarding_receipt;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'stale-ride') END;
END;

-- Capture only a new, consented enrollment in its own transaction. Existing
-- addresses and browser positions never create an initial motion cursor.
CREATE TABLE IF NOT EXISTS world63_birth_motion_origin(
 uid TEXT NOT NULL REFERENCES users(id),cid TEXT NOT NULL,world_epoch TEXT NOT NULL,
 registration TEXT NOT NULL, revision INTEGER NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,
 PRIMARY KEY(uid,cid,world_epoch)
);
CREATE TRIGGER IF NOT EXISTS world63_motion_origin AFTER UPDATE OF body ON society_entities
WHEN OLD.kind='people' AND NEW.kind='people' AND OLD.revision=0
 AND OLD.entity_id=NEW.entity_id AND json_type(OLD.body,'$.birthHome') IS NULL
 AND json_extract(NEW.body,'$.generation')=1 AND json_extract(OLD.body,'$.generation')=1
 AND json_extract(OLD.body,'$.cid')=json_extract(NEW.body,'$.cid')
 AND json_extract(OLD.body,'$.birthInvite.cid')=json_extract(NEW.body,'$.cid')
 AND json_type(OLD.body,'$.birthInvite.consent')='text'
 AND json_type(NEW.body,'$.birthHome.registration')='text'
 AND json_type(NEW.body,'$.birthHome.x')='integer' AND json_type(NEW.body,'$.birthHome.y')='integer'
 AND NEW.revision=(SELECT version+1 FROM society_world WHERE singleton=1)
BEGIN
 INSERT INTO world63_birth_motion_origin
 SELECT NEW.entity_id,json_extract(NEW.body,'$.cid'),request_id||':'||world_ms,
  json_extract(NEW.body,'$.birthHome.registration'),NEW.revision,
  json_extract(NEW.body,'$.birthHome.x'),json_extract(NEW.body,'$.birthHome.y')
 FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR
      (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1;
END;

-- Only the latest vehicle observation is needed. Never retain passenger
-- account IDs, coordinates reported by clients or a location history here.
CREATE TABLE IF NOT EXISTS world63_bus_vehicle_frames(
 world_epoch TEXT NOT NULL,vehicle_id TEXT NOT NULL,revision INTEGER NOT NULL,
 world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,motion_ms INTEGER NOT NULL,
 surface_version INTEGER NOT NULL,ground_revision INTEGER NOT NULL,
 capture_id TEXT NOT NULL UNIQUE,body TEXT NOT NULL CHECK(json_valid(body)),
 PRIMARY KEY(world_epoch,vehicle_id)
);

-- Intent and the final short alignment are committed together. Only this
-- exact stationary cursor can authorize the next private boarding action.
CREATE TABLE IF NOT EXISTS world63_bus_wait(
 prior TEXT NOT NULL UNIQUE, receipt TEXT PRIMARY KEY, route TEXT NOT NULL,
 x REAL NOT NULL,y REAL NOT NULL,motion_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL
);
CREATE TRIGGER IF NOT EXISTS world63_wait_on_arrival AFTER INSERT ON world63_bus_wait BEGIN
 UPDATE world63_bus_motion SET seq=seq+1,receipt=NEW.receipt,x=NEW.x,y=NEW.y,
  motion_ms=NEW.motion_ms,world_ms=NEW.world_ms
 WHERE receipt=NEW.prior AND lease IS NULL AND motion_ms<=NEW.motion_ms AND world_ms<=NEW.world_ms;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'stale-platform') END;
END;
CREATE TRIGGER IF NOT EXISTS world63_leave_platform AFTER UPDATE OF receipt ON world63_bus_motion
WHEN OLD.receipt<>NEW.receipt BEGIN
 DELETE FROM world63_bus_wait WHERE receipt=OLD.receipt;
END;

-- The collision and allocation snapshots are scoped to the current vehicle.
-- A blocked, newer or partial observation invalidates a stale boarding read.
CREATE TABLE IF NOT EXISTS world63_bus_surfaces(
 world_epoch TEXT NOT NULL,vehicle_id TEXT NOT NULL,revision INTEGER NOT NULL,
 world_version INTEGER NOT NULL,motion_ms INTEGER NOT NULL,surface_version INTEGER NOT NULL,
 token TEXT NOT NULL UNIQUE,body TEXT NOT NULL CHECK(json_valid(body)),
 PRIMARY KEY(world_epoch,vehicle_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS world63_bus_seat_active_all_cycles
 ON world63_confirmed_bus_rides(world_epoch,vehicle_id,seat_id)
 WHERE delivered_motion_ms IS NULL AND topology_version='apricot-city-v2/verified-frame/1';

-- A claim and its signed-off server observations are one SQLite operation.
-- Only derived operational evidence is kept, not the surrounding bodies.
CREATE TABLE IF NOT EXISTS world63_bus_board_evidence(
 lease_id TEXT PRIMARY KEY REFERENCES world63_confirmed_bus_rides(lease_id),
 frame TEXT NOT NULL,surface TEXT NOT NULL,capacity INTEGER NOT NULL,npc INTEGER NOT NULL,
 external_count INTEGER NOT NULL
);
CREATE TRIGGER IF NOT EXISTS world63_commit_seat AFTER INSERT ON world63_confirmed_bus_rides
WHEN NEW.topology_version='apricot-city-v2/verified-frame/1' BEGIN
 INSERT INTO world63_bus_board_evidence
 SELECT NEW.lease_id,f.capture_id,v.token,json_extract(v.body,'$.inventory.capacity'),
  json_extract(v.body,'$.inventory.reserved'),json_array_length(v.body,'$.inventory.external')
 FROM world63_bus_vehicle_frames f JOIN world63_bus_surfaces v
 ON v.token=json_extract(f.body,'$.surfaceToken') AND v.world_epoch=f.world_epoch AND v.vehicle_id=f.vehicle_id
 WHERE f.world_epoch=NEW.world_epoch AND f.vehicle_id=NEW.vehicle_id
 AND f.revision=NEW.clock_revision AND f.revision=v.revision AND f.surface_version=v.surface_version
 AND f.motion_ms=v.motion_ms AND f.motion_ms=NEW.boarded_motion_ms AND f.world_ms=NEW.boarded_world_ms
 AND f.world_version=v.world_version AND f.world_version=(SELECT version FROM society_world WHERE singleton=1)
 AND json_extract(f.body,'$.doorOpen')=1 AND json_extract(f.body,'$.safe')=1
 AND json_extract(f.body,'$.route')=NEW.route_key AND json_extract(f.body,'$.cycle')=NEW.cycle
 AND json_extract(f.body,'$.atStop')=NEW.from_stop AND json_extract(f.body,'$.nextStop')=NEW.to_stop
 AND NEW.seat_id IN (SELECT value FROM json_each(v.body,'$.inventory.seats'));
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'stale-seat-evidence') END;
END;

-- The frame row advances in place for each vehicle. Retain the first
-- accepted door-open instant for each occupied destination, so a reload
-- after that dwell can still verify it. Never manufacture a past stop.
CREATE TABLE IF NOT EXISTS world63_bus_arrival_windows(
 lease_id TEXT PRIMARY KEY REFERENCES world63_confirmed_bus_rides(lease_id),
 frame TEXT NOT NULL, surface TEXT NOT NULL, opened_motion_ms INTEGER NOT NULL,
 opened_world_ms INTEGER NOT NULL,ground_revision INTEGER NOT NULL
);
CREATE TRIGGER IF NOT EXISTS world63_note_verified_exit AFTER UPDATE ON world63_bus_vehicle_frames
WHEN json_extract(NEW.body,'$.doorOpen')=1 AND json_extract(NEW.body,'$.safe')=1 BEGIN
 INSERT INTO world63_bus_arrival_windows
 SELECT r.lease_id,NEW.capture_id,s.token,NEW.motion_ms,NEW.world_ms,NEW.ground_revision
 FROM world63_confirmed_bus_rides r
 JOIN world63_bus_board_evidence b ON b.lease_id=r.lease_id
 JOIN world63_bus_surfaces s ON s.token=json_extract(NEW.body,'$.surfaceToken')
 WHERE r.delivered_motion_ms IS NULL AND r.world_epoch=NEW.world_epoch AND r.vehicle_id=NEW.vehicle_id
 AND r.clock_revision=NEW.revision AND r.arrival_phase<=NEW.motion_ms
 AND r.cycle=json_extract(NEW.body,'$.cycle') AND r.to_stop=json_extract(NEW.body,'$.atStop')
 AND NEW.world_version=(SELECT version FROM society_world WHERE singleton=1)
 ON CONFLICT(lease_id) DO NOTHING;
END;
