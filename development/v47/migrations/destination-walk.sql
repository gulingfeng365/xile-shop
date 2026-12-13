-- M47: append-only memorabilia. No account, ticket, seat, inventory or avatar updates.
CREATE TABLE IF NOT EXISTS xile_sq_reliefs(
 owner TEXT NOT NULL,
 ticket TEXT NOT NULL REFERENCES xile_transit_ticket(id),
 stage INTEGER NOT NULL CHECK(stage BETWEEN 0 AND 2),
 request TEXT NOT NULL,
 proof TEXT NOT NULL,
 route TEXT NOT NULL CHECK(length(route) BETWEEN 1 AND 512),
 world_ms INTEGER NOT NULL,
 map_version INTEGER NOT NULL CHECK(map_version=1),
 PRIMARY KEY(owner,ticket,stage),
 UNIQUE(owner,request)
) STRICT;
CREATE INDEX IF NOT EXISTS xile_sq_history ON xile_sq_reliefs(owner,world_ms DESC) WHERE stage=2;
