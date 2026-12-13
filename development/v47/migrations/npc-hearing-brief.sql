-- XILE_WORLD_DB only. Meeting + NPC is a natural idempotency key.
CREATE TABLE IF NOT EXISTS xile_hb47_notes (
 meeting TEXT NOT NULL REFERENCES xile_ph47_meeting(id),
 npc TEXT NOT NULL CHECK(length(npc)=7 AND (npc BETWEEN 'NPC-001' AND 'NPC-020' OR npc BETWEEN 'NPC-147' AND 'NPC-150')),
 question TEXT NOT NULL CHECK(question IN ('reach','carry')),
 source TEXT NOT NULL CHECK(length(source) BETWEEN 6 AND 40),
 observed INTEGER NOT NULL,
 recorded INTEGER NOT NULL CHECK(recorded>=observed),
 place TEXT NOT NULL CHECK(place IN ('bank','reading','archive','shop')),
 kind TEXT NOT NULL CHECK(kind IN ('access','delivery','unknown')),
 snapshot TEXT NOT NULL CHECK(json_valid(snapshot) AND length(snapshot)<1200),
 edition INTEGER NOT NULL DEFAULT 1 CHECK(edition=1),
 PRIMARY KEY(meeting,npc)
) STRICT, WITHOUT ROWID;
