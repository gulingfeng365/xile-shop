-- XILE_WORLD_DB. Independent L2 continuation; no update, backfill or change to L1.
CREATE TABLE IF NOT EXISTS xile_nlife2_origin (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 opened INTEGER NOT NULL CHECK(opened>=0)
) STRICT;
CREATE TABLE IF NOT EXISTS xile_nlife2_days (
 day INTEGER PRIMARY KEY CHECK(day>=0),
 state TEXT NOT NULL CHECK(json_valid(state) AND json_array_length(state)=12),
 events TEXT NOT NULL CHECK(json_valid(events)),
 version INTEGER NOT NULL DEFAULT 2 CHECK(version=2),
 committed INTEGER NOT NULL CHECK(day<(committed+28800000)/86400000)
) STRICT;
