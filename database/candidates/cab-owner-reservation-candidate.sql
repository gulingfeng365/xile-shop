-- Candidate ONLY: do not apply to production. No duplicate vehicle/title,
-- operating-licence, account, workforce, parking, or financial registry.
-- Source owners retain their records; these are only reference-bound reservations.
CREATE TABLE IF NOT EXISTS cab_owner_candidate_reservations(
 reservation_id TEXT PRIMARY KEY,
 actor_uid TEXT NOT NULL, actor_cid TEXT NOT NULL, actor_generation INTEGER NOT NULL CHECK(actor_generation>0),
 vehicle_id TEXT NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('taxi','ridehail')), operator_id TEXT NOT NULL, operator_licence_ref TEXT NOT NULL,
 title_ref TEXT NOT NULL, driver_assignment_ref TEXT NOT NULL, movement_ref TEXT NOT NULL,
 parking_ref TEXT NOT NULL, route_ref TEXT NOT NULL, epoch_id TEXT NOT NULL, owner_version INTEGER NOT NULL,
 created_ms INTEGER NOT NULL, expires_ms INTEGER NOT NULL CHECK(expires_ms>created_ms),
 status TEXT NOT NULL CHECK(status IN ('waiting','riding','cancelled','expired','completed')),
 CHECK(length(reservation_id)>0)
);
CREATE UNIQUE INDEX IF NOT EXISTS cab_owner_candidate_one_active_vehicle
 ON cab_owner_candidate_reservations(vehicle_id) WHERE status IN ('waiting','riding');
CREATE UNIQUE INDEX IF NOT EXISTS cab_owner_candidate_one_active_passenger
 ON cab_owner_candidate_reservations(actor_uid,actor_cid,actor_generation) WHERE status IN ('waiting','riding');
-- UID uniqueness prevents old-life active reservations silently coexisting
-- with a new-generation reservation; owner reconciliation is needed.
CREATE UNIQUE INDEX IF NOT EXISTS cab_owner_candidate_one_active_account
 ON cab_owner_candidate_reservations(actor_uid) WHERE status IN ('waiting','riding');
