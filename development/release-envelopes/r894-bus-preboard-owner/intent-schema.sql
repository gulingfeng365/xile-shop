-- PROPOSED DDL FOR ISOLATED VALIDATION ONLY. Not installed or added to production migrations.
-- Production attachment requires an exact, existing official authority fence
-- in the same transaction; no stand-in test authority table in production.
CREATE TABLE IF NOT EXISTS preboard_bus_intent (
 owner_uid TEXT NOT NULL,
 owner_cid TEXT NOT NULL,
 generation INTEGER NOT NULL CHECK(generation>0),
 epoch TEXT NOT NULL,
 scope TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision>0),
 state TEXT NOT NULL CHECK(state IN ('pending','claimed','cancelled')),
 route_json TEXT NOT NULL CHECK(json_valid(route_json)),
 route_proof TEXT NOT NULL,
 saved_elapsed INTEGER NOT NULL CHECK(saved_elapsed>=0),
 expires_elapsed INTEGER NOT NULL CHECK(expires_elapsed>=saved_elapsed),
 saved_wall INTEGER NOT NULL CHECK(saved_wall>=0),
 expires_wall INTEGER NOT NULL CHECK(expires_wall>=saved_wall),
 position_revision INTEGER NOT NULL CHECK(position_revision>=0),
 position_proof TEXT NOT NULL,
 PRIMARY KEY(owner_uid,owner_cid,generation,epoch,scope)
) WITHOUT ROWID;
