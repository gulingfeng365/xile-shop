-- XILE_WORLD_DB after the canonical clock. No accounts or other inventory changes.
CREATE TABLE IF NOT EXISTS xile_room_visits (
 ticket TEXT PRIMARY KEY NOT NULL CHECK(length(ticket)=36),
 guest TEXT NOT NULL CHECK(length(guest)=64),
 slot INTEGER NOT NULL CHECK(slot>=0 AND slot%1800000=0),
 seat INTEGER NOT NULL CHECK(seat IN (1,2,3)),
 booked INTEGER NOT NULL CHECK(booked>=0 AND booked<slot+1320000),
 booking TEXT NOT NULL UNIQUE CHECK(length(booking)=64),
 canceled INTEGER CHECK(canceled>=booked AND canceled<slot+1320000),
 cancellation TEXT UNIQUE CHECK(length(cancellation)=64),
 arrived INTEGER CHECK(arrived>=booked AND arrived>=slot AND arrived<slot+1320000),
 entry TEXT UNIQUE CHECK(length(entry)=64),
 activity TEXT CHECK(activity IN ('music','window')),
 extra INTEGER CHECK(extra IN (0,4) AND (seat=3 OR extra=0)),
 stamina INTEGER CHECK(stamina BETWEEN 20 AND 100),
 done INTEGER,
 CHECK((cancellation IS NULL)=(canceled IS NULL)),
 CHECK(canceled IS NULL OR arrived IS NULL),
 CHECK((arrived IS NULL)=(entry IS NULL) AND (arrived IS NULL)=(activity IS NULL) AND (arrived IS NULL)=(extra IS NULL) AND (arrived IS NULL)=(stamina IS NULL) AND (arrived IS NULL)=(done IS NULL)),
 CHECK(done=arrived+CASE activity WHEN 'music' THEN 480000 ELSE 240000 END)
);
CREATE UNIQUE INDEX IF NOT EXISTS xile_room_seats ON xile_room_visits(slot,seat) WHERE canceled IS NULL;
CREATE INDEX IF NOT EXISTS xile_room_log ON xile_room_visits(guest,booked DESC);
CREATE INDEX IF NOT EXISTS xile_room_recent ON xile_room_visits(guest,slot DESC) WHERE canceled IS NULL;
CREATE INDEX IF NOT EXISTS xile_room_done ON xile_room_visits(guest,done DESC) WHERE done IS NOT NULL;
CREATE TABLE IF NOT EXISTS xile_room_helpers (
 slot INTEGER PRIMARY KEY NOT NULL CHECK(slot>=0 AND slot%1800000=0),
 kit TEXT NOT NULL CHECK(kit IN ('music','window')),
 helper TEXT NOT NULL CHECK(length(helper)=64),
 reserved INTEGER NOT NULL CHECK(reserved>=0 AND reserved<slot),
 receipt TEXT UNIQUE NOT NULL CHECK(length(receipt)=64)
);
CREATE INDEX IF NOT EXISTS xile_room_shifts ON xile_room_helpers(helper,slot DESC);
