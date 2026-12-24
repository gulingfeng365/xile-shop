-- NEW dedicated isolated simulation D1 only. No shared clock writes.
CREATE TABLE isolated_clock_anchor(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 domain TEXT NOT NULL,epoch TEXT NOT NULL,
 anchor_world_ms INTEGER NOT NULL,anchor_motion_ms INTEGER NOT NULL,anchor_wall_ms INTEGER NOT NULL,
 public_server_ms INTEGER NOT NULL,revision INTEGER NOT NULL,rate REAL NOT NULL CHECK(rate IN (1.5,50))
) STRICT;
CREATE TRIGGER isolated_clock_anchor_update BEFORE UPDATE ON isolated_clock_anchor
 BEGIN SELECT RAISE(ABORT,'immutable isolated clock anchor'); END;
CREATE TRIGGER isolated_clock_anchor_delete BEFORE DELETE ON isolated_clock_anchor
 BEGIN SELECT RAISE(ABORT,'immutable isolated clock anchor'); END;
-- Physical samples use a write/RETURNING on the same D1 writer as the
-- upcoming short-hop commit, not a possibly remote read-replica wall.
CREATE TABLE isolated_clock_physical_sample(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 sample_id TEXT NOT NULL UNIQUE,domain TEXT NOT NULL,epoch TEXT NOT NULL,revision INTEGER NOT NULL,
 wall_ms INTEGER NOT NULL,motion_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL
) STRICT;
