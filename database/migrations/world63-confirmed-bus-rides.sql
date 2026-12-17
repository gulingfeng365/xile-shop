-- Dormant candidate. Install only after the same authoritative motion owner
-- can verify a real board receipt and atomically commit the destination curb.
CREATE TABLE IF NOT EXISTS world63_confirmed_bus_rides(
 lease_id TEXT PRIMARY KEY,
 boarding_receipt TEXT NOT NULL UNIQUE,
 uid TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 cid TEXT,
 generation INTEGER NOT NULL CHECK(generation>=1),
 world_epoch TEXT NOT NULL,
 topology_version TEXT NOT NULL,
 geometry_digest TEXT NOT NULL CHECK(length(geometry_digest)=64),
 route_key TEXT NOT NULL CHECK(route_key='apricot-north-bus:06'),
 vehicle_id TEXT NOT NULL CHECK(vehicle_id=route_key),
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
