-- Dormant candidate. Install only after the same authoritative motion owner
-- can verify a real board receipt and atomically commit the destination curb.
CREATE TABLE IF NOT EXISTS world63_confirmed_bus_rides(
 lease_id TEXT PRIMARY KEY,
 boarding_receipt TEXT NOT NULL UNIQUE,
 uid TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 generation INTEGER NOT NULL CHECK(generation>=1),
 world_epoch TEXT NOT NULL,
 topology_version TEXT NOT NULL,
 route_key TEXT NOT NULL CHECK(route_key='apricot-north-bus:06'),
 cycle INTEGER NOT NULL CHECK(cycle>=0),
 from_stop TEXT NOT NULL,
 to_stop TEXT NOT NULL,
 boarded_world_ms INTEGER NOT NULL CHECK(boarded_world_ms>=0),
 arrival_phase REAL NOT NULL CHECK(arrival_phase>boarded_world_ms/50.0),
 curb_x INTEGER NOT NULL,
 curb_y INTEGER NOT NULL,
 delivered_world_ms INTEGER,
 CHECK(from_stop<>to_stop),
 CHECK(delivered_world_ms IS NULL OR delivered_world_ms>=arrival_phase*50)
);
CREATE UNIQUE INDEX IF NOT EXISTS world63_confirmed_bus_rides_active ON world63_confirmed_bus_rides
 (uid,generation,world_epoch) WHERE delivered_world_ms IS NULL;
