-- XILE_WORLD_DB, run after xile_nlife_days. Append-only V1 surveys.
CREATE TABLE IF NOT EXISTS xile_npc_polls (
 id TEXT PRIMARY KEY NOT NULL CHECK(length(id)=36),
 by_key TEXT NOT NULL CHECK(length(by_key)=64),
 request_key TEXT UNIQUE NOT NULL CHECK(length(request_key)=64),
 published INTEGER NOT NULL,
 day INTEGER NOT NULL CHECK(day=(published+28800000)/86400000-1),
 question TEXT NOT NULL CHECK(question IN ('bus','hours','clubs')),
 n INTEGER NOT NULL CHECK(n IN (6,9)),
 source TEXT NOT NULL CHECK(source IN ('none','partial','full')),
 edition INTEGER NOT NULL DEFAULT 1 CHECK(edition=1),
 snapshot TEXT NOT NULL CHECK(json_valid(snapshot) AND length(snapshot)<=3800),
 result TEXT NOT NULL CHECK(json_valid(result) AND length(result)<=1800),
 checksum TEXT NOT NULL CHECK(length(checksum)=64),
 UNIQUE(by_key,day,question),
 UNIQUE(day,question,n,source)
) STRICT;
CREATE INDEX IF NOT EXISTS xile_npc_polls_board ON xile_npc_polls(published DESC,id);
