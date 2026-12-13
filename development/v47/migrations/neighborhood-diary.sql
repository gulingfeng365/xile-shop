-- XILE_WORLD_DB only. One commitment and one possible resolution per person/visit.
CREATE TABLE IF NOT EXISTS xile_diary_events (
 actor TEXT NOT NULL CHECK(length(actor)=64),
 receipt TEXT NOT NULL CHECK(length(receipt)=64),
 proof TEXT NOT NULL CHECK(length(proof)=64),
 npc_uid TEXT NOT NULL CHECK(npc_uid GLOB 'NPC-[0-9][0-9][0-9]' AND npc_uid BETWEEN 'NPC-001' AND 'NPC-150'),
 starts INTEGER NOT NULL,
 ends INTEGER NOT NULL CHECK(ends>starts),
 place TEXT NOT NULL CHECK(place IN ('shop','archive','reading','bank')),
 topic TEXT NOT NULL,
 verb TEXT NOT NULL CHECK(verb IN ('promise','cancel','help','note')),
 choice INTEGER,
 feedback TEXT NOT NULL CHECK(length(feedback) BETWEEN 1 AND 260),
 world_ms INTEGER NOT NULL CHECK(world_ms>=0 AND world_ms<ends),
 server_ms INTEGER NOT NULL,
 version INTEGER NOT NULL DEFAULT 1 CHECK(version=1),
 PRIMARY KEY(actor,receipt),
 CHECK((verb IN ('help','note') AND choice IS NOT NULL AND choice IN (0,1))
   OR (verb IN ('promise','cancel') AND choice IS NULL)),
 CHECK((verb='help' AND world_ms>=starts) OR (verb<>'help' AND world_ms<starts))
) STRICT, WITHOUT ROWID;
CREATE UNIQUE INDEX IF NOT EXISTS xile_diary_visits ON xile_diary_events(actor,npc_uid,starts,(verb='promise'));
CREATE INDEX IF NOT EXISTS xile_diary_upcoming ON xile_diary_events(actor,ends,starts) WHERE verb='promise';
CREATE INDEX IF NOT EXISTS xile_diary_private ON xile_diary_events(actor,npc_uid,world_ms DESC,server_ms DESC);
CREATE INDEX IF NOT EXISTS xile_diary_recent ON xile_diary_events(actor,world_ms DESC,server_ms DESC);
CREATE INDEX IF NOT EXISTS xile_diary_limits ON xile_diary_events(actor,server_ms DESC);
