-- Only for dedicated single-account cloned simulation database, never formal D1.
-- No HTTP or automatic admission. Provisioning reviewed separately.
CREATE TABLE isolated_motion_identity(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 domain TEXT NOT NULL,
 uid TEXT NOT NULL UNIQUE REFERENCES users(id),
 cid TEXT NOT NULL,
 generation INTEGER NOT NULL CHECK(generation>0)
) STRICT;
CREATE TRIGGER isolated_motion_identity_update BEFORE UPDATE ON isolated_motion_identity
 BEGIN SELECT RAISE(ABORT,'immutable isolated motion identity'); END;
CREATE TRIGGER isolated_motion_identity_delete BEFORE DELETE ON isolated_motion_identity
 BEGIN SELECT RAISE(ABORT,'immutable isolated motion identity'); END;
