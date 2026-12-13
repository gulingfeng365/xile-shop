-- M44 additive only; XILE_WORLD_DB, after xile_world_now. No change to the account database.
CREATE TABLE IF NOT EXISTS xile_transit_ticket (
 id TEXT PRIMARY KEY NOT NULL,
 owner TEXT NOT NULL,
 request_id TEXT NOT NULL,
 route_json TEXT NOT NULL CHECK(json_valid(route_json) AND json_array_length(route_json) BETWEEN 1 AND 3),
 origin TEXT NOT NULL CHECK(origin IN ('bus','sq','nw','dh')),
 dest TEXT NOT NULL CHECK(dest IN ('bus','sq','nw','dh') AND origin<>dest),
 created_ms INTEGER NOT NULL,
 departure_ms INTEGER NOT NULL,
 arrival_ms INTEGER NOT NULL,
 cancel_id TEXT,
 cancelled_ms INTEGER,
 UNIQUE(owner,request_id),
 UNIQUE(owner,cancel_id),
 CHECK(created_ms>=0 AND created_ms<departure_ms AND departure_ms<arrival_ms),
 CHECK((cancel_id IS NULL)=(cancelled_ms IS NULL)),
 CHECK(cancelled_ms IS NULL OR (created_ms<=cancelled_ms AND cancelled_ms<departure_ms))
) STRICT;
CREATE INDEX IF NOT EXISTS xile_transit_owner ON xile_transit_ticket(owner,created_ms DESC);
CREATE INDEX IF NOT EXISTS xile_transit_latest ON xile_transit_ticket(owner,arrival_ms DESC) WHERE cancelled_ms IS NULL;
CREATE TABLE IF NOT EXISTS xile_transit_seat (
 ticket TEXT NOT NULL REFERENCES xile_transit_ticket(id),
 seq INTEGER NOT NULL CHECK(seq BETWEEN 0 AND 2),
 service TEXT NOT NULL,
 departure_ms INTEGER NOT NULL,
 capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 3),
 seat INTEGER NOT NULL CHECK(seat BETWEEN 1 AND capacity),
 released INTEGER NOT NULL DEFAULT 0 CHECK(released IN(0,1)),
 PRIMARY KEY(ticket,seq)
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS xile_transit_slot ON xile_transit_seat(service,seat) WHERE released=0;
CREATE INDEX IF NOT EXISTS xile_transit_upcoming ON xile_transit_seat(departure_ms,service) WHERE released=0;
