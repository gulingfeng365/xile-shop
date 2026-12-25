-- Proposed for a new private POP pilot D1 ONLY. Never run against official
-- XILE_DB. No seeded live identity/authority, no auto-activation, no economy.
CREATE TABLE pop_pilot_duty_head(
 epoch_id TEXT PRIMARY KEY CHECK(epoch_id LIKE 'synthetic.%'),
 scope TEXT NOT NULL CHECK(scope='private-pop-duty-d1-v1'),
 world_version INTEGER NOT NULL CHECK(world_version>0),
 scene_rev INTEGER NOT NULL CHECK(scene_rev>0),
 world_ms INTEGER NOT NULL CHECK(world_ms>=0),
 motion_ms INTEGER NOT NULL CHECK(motion_ms>=0)
);
CREATE TABLE pop_pilot_duty_binding(
 epoch_id TEXT NOT NULL REFERENCES pop_pilot_duty_head(epoch_id),
 actor_index INTEGER NOT NULL CHECK(actor_index>=0),
 actor_id TEXT NOT NULL,
 cid TEXT NOT NULL,
 generation INTEGER NOT NULL CHECK(generation>0),
 identity_rev INTEGER NOT NULL CHECK(identity_rev>0),
 assignment_id TEXT NOT NULL,
 assignment_rev INTEGER NOT NULL CHECK(assignment_rev>0),
 employer_id TEXT NOT NULL,
 employer_rev INTEGER NOT NULL CHECK(employer_rev>0),
 role_key TEXT NOT NULL,
 shift_group INTEGER NOT NULL CHECK(shift_group>=0),
 origin TEXT NOT NULL CHECK(origin IN ('reserved-fixed-seat','authorized-local-placement')),
 PRIMARY KEY(epoch_id,actor_index),
 UNIQUE(epoch_id,cid), UNIQUE(epoch_id,actor_id), UNIQUE(epoch_id,assignment_id)
);
CREATE TABLE pop_pilot_duty_receipt(
 epoch_id TEXT NOT NULL REFERENCES pop_pilot_duty_head(epoch_id),
 request_id TEXT NOT NULL,
 actor_index INTEGER NOT NULL,
 cid TEXT NOT NULL,
 generation INTEGER NOT NULL CHECK(generation>0),
 assignment_id TEXT NOT NULL,
 assignment_rev INTEGER NOT NULL CHECK(assignment_rev>0),
 employer_id TEXT NOT NULL,
 employer_rev INTEGER NOT NULL CHECK(employer_rev>0),
 role_key TEXT NOT NULL,
 shift_start INTEGER NOT NULL CHECK(shift_start>=0),
 kind TEXT NOT NULL CHECK(kind IN ('checkin','service')),
 reference_key TEXT NOT NULL,
 proof_key TEXT NOT NULL,
 performed_at INTEGER NOT NULL CHECK(performed_at>=shift_start),
 UNIQUE(epoch_id,actor_index,assignment_id,generation,assignment_rev,shift_start,kind,reference_key),
 UNIQUE(epoch_id,proof_key),
 PRIMARY KEY(epoch_id,request_id),
 FOREIGN KEY(epoch_id,actor_index) REFERENCES pop_pilot_duty_binding(epoch_id,actor_index)
);
CREATE INDEX pop_pilot_duty_person_shift ON pop_pilot_duty_receipt(epoch_id,actor_index,assignment_id,shift_start,kind);
