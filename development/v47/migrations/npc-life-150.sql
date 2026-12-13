-- L3 ordinary profiles only. XILE_WORLD_DB, additive; never set the origin from L1/L2.
CREATE TABLE IF NOT EXISTS xile_nlife3_origin (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 opened INTEGER NOT NULL CHECK(opened>=0)
) STRICT;
CREATE TABLE IF NOT EXISTS xile_nlife3_checkpoint (
 circle INTEGER NOT NULL CHECK(circle BETWEEN 0 AND 6),
 thru INTEGER NOT NULL CHECK(thru>=0),
 packed TEXT NOT NULL CHECK(json_valid(packed) AND json_array_length(packed)=18),
 committed INTEGER NOT NULL CHECK(thru+1<(committed+28800000)/86400000),
 edition INTEGER NOT NULL DEFAULT 3 CHECK(edition=3),
 PRIMARY KEY(circle,thru)
) STRICT, WITHOUT ROWID;
