-- M47. Apply only to the world binding after M44 transit and clock. No updates to travel tickets.
CREATE TABLE IF NOT EXISTS xile_journey_events (
 owner TEXT NOT NULL,
 request_id TEXT NOT NULL CHECK(length(request_id)=36),
 digest TEXT NOT NULL CHECK(length(digest)=64),
 ticket TEXT NOT NULL REFERENCES xile_transit_ticket(id),
 plan TEXT NOT NULL CHECK(length(plan)=36),
 revision INTEGER NOT NULL CHECK(revision BETWEEN 1 AND 2147483647),
 action TEXT NOT NULL CHECK(action IN ('save','cancel','stamp')),
 activity TEXT NOT NULL CHECK(length(activity) BETWEEN 2 AND 32),
 start_ms INTEGER NOT NULL CHECK(start_ms BETWEEN 0 AND 253402271999999 AND start_ms%900000=0),
 end_ms INTEGER NOT NULL CHECK(end_ms>start_ms AND end_ms<=253402271999999),
 world_ms INTEGER NOT NULL CHECK(world_ms BETWEEN 0 AND 253402271999999),
 server_ms INTEGER NOT NULL CHECK(server_ms BETWEEN 0 AND 253402271999999),
 UNIQUE(owner,request_id),
 UNIQUE(owner,plan,revision),
 CHECK(action!='stamp' OR (start_ms<=world_ms AND world_ms<end_ms)),
 CHECK(action!='save' OR world_ms<start_ms)
) STRICT;
CREATE INDEX IF NOT EXISTS xile_journey_recent ON xile_journey_events(owner,server_ms DESC);
CREATE INDEX IF NOT EXISTS xile_journey_ticket ON xile_journey_events(owner,ticket,start_ms);
CREATE INDEX IF NOT EXISTS xile_journey_stamps ON xile_journey_events(owner,world_ms DESC) WHERE action='stamp';
CREATE INDEX IF NOT EXISTS xile_journey_open ON xile_journey_events(owner,end_ms) WHERE action='save';
-- Two shared beds per stop and night. All release and check-in facts are append-only.
CREATE TABLE IF NOT EXISTS xile_journey_beds (
 owner TEXT NOT NULL,
 request_id TEXT NOT NULL CHECK(length(request_id)=36),
 digest TEXT NOT NULL CHECK(length(digest)=64),
 ticket TEXT NOT NULL REFERENCES xile_transit_ticket(id),
 stay TEXT NOT NULL CHECK(length(stay)=36),
 revision INTEGER NOT NULL,
 action TEXT NOT NULL CHECK(action IN ('lodge','checkin','leave')),
 stop TEXT NOT NULL CHECK(stop IN ('bus','sq','nw','dh')),
 night_ms INTEGER NOT NULL CHECK(night_ms BETWEEN 0 AND 253402235999999 AND night_ms%86400000=46800000),
 bed INTEGER NOT NULL CHECK(bed BETWEEN 1 AND 2),
 world_ms INTEGER NOT NULL CHECK(world_ms BETWEEN 0 AND 253402271999999),
 server_ms INTEGER NOT NULL CHECK(server_ms BETWEEN 0 AND 253402271999999),
 UNIQUE(owner,request_id),
 UNIQUE(owner,stay,revision),
 CHECK((action='lodge' AND revision=1 AND world_ms<night_ms+14400000)
    OR (action='checkin' AND revision=2 AND night_ms<=world_ms AND world_ms<night_ms+14400000)
    OR (action='leave' AND revision IN (2,3) AND world_ms<night_ms+36000000))
) STRICT;
CREATE INDEX IF NOT EXISTS xile_beds_capacity ON xile_journey_beds(night_ms,stop,bed);
CREATE INDEX IF NOT EXISTS xile_beds_mine ON xile_journey_beds(owner,night_ms DESC);
CREATE INDEX IF NOT EXISTS xile_beds_recent ON xile_journey_beds(owner,server_ms DESC);
