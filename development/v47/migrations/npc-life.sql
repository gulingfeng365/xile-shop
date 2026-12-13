-- XILE_WORLD_DB only; requires world-clock + xile_diary_events. No seed writes.
CREATE TABLE IF NOT EXISTS xile_nlife_origin (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 opened INTEGER NOT NULL CHECK(opened>=0)
) STRICT;
CREATE TABLE IF NOT EXISTS xile_nlife_days (
 day INTEGER PRIMARY KEY CHECK(day>=0),
 state TEXT NOT NULL CHECK(json_valid(state)),
 events TEXT NOT NULL CHECK(json_valid(events)),
 version INTEGER NOT NULL DEFAULT 1 CHECK(version=1),
 committed INTEGER NOT NULL CHECK(day<(committed+28800000)/86400000)
) STRICT;
CREATE TABLE IF NOT EXISTS xile_nlife_advice (
 actor TEXT NOT NULL CHECK(length(actor)=64),
 receipt TEXT NOT NULL CHECK(length(receipt)=64),
 npc TEXT NOT NULL CHECK(npc BETWEEN 'NPC-001' AND 'NPC-008' OR npc BETWEEN 'NPC-147' AND 'NPC-150'),
 proposed INTEGER NOT NULL,
 due INTEGER NOT NULL CHECK(due>proposed AND due%900000=0),
 activity TEXT NOT NULL CHECK(activity IN ('shop','archive','reading','bank')),
 topic TEXT NOT NULL,
 alternative INTEGER NOT NULL CHECK(alternative IN (0,1)),
 PRIMARY KEY(actor,receipt),
 UNIQUE(due,npc)
) STRICT, WITHOUT ROWID;
CREATE UNIQUE INDEX IF NOT EXISTS xile_nlife_once_daily ON xile_nlife_advice(actor,((proposed+28800000)/86400000));
