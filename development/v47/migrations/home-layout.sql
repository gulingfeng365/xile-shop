-- XILE_WORLD_DB only. Requires shared xile_world_now. No links to home identities, zone, wallet or inventory.
CREATE TABLE IF NOT EXISTS xile_room_layout (
 actor TEXT PRIMARY KEY CHECK(length(actor)=64),
 revision INTEGER NOT NULL CHECK(revision BETWEEN 1 AND 2147483647),
 layout TEXT NOT NULL CHECK(json_valid(layout) AND length(layout)<=1024),
 receipt TEXT NOT NULL CHECK(length(receipt)=64),
 proof TEXT NOT NULL CHECK(length(proof)=64),
 world_ms INTEGER NOT NULL CHECK(world_ms BETWEEN 0 AND 253402271999999),
 server_ms INTEGER NOT NULL CHECK(server_ms>=0),
 minute_ops INTEGER NOT NULL CHECK(minute_ops BETWEEN 1 AND 12),
 day_ops INTEGER NOT NULL CHECK(day_ops BETWEEN 1 AND 100),
 ticket TEXT,
 expiry INTEGER,
 CHECK((ticket IS NULL AND expiry IS NULL) OR (ticket IS NOT NULL AND length(ticket)=64 AND expiry IS NOT NULL AND expiry=server_ms+900000))
) STRICT, WITHOUT ROWID;
CREATE UNIQUE INDEX IF NOT EXISTS xile_room_tickets ON xile_room_layout(ticket) WHERE ticket IS NOT NULL;
