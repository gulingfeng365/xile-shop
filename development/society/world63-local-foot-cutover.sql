-- Dedicated single-role isolated SIM only, separate approval/provisioning.
-- No rollback to the retired writer is provided: its foot is obsolete once
-- local movement starts. A future reverse handoff must use the actual head.
CREATE TABLE isolated_local_foot_cutover(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 scope TEXT NOT NULL UNIQUE,seed TEXT NOT NULL CHECK(json_valid(seed)),
 phase TEXT NOT NULL CHECK(phase IN('sealed','active'))
);
CREATE TRIGGER isolated_local_cutover_immutable BEFORE UPDATE ON isolated_local_foot_cutover
WHEN NEW.singleton IS NOT OLD.singleton OR NEW.scope IS NOT OLD.scope
 OR NEW.seed IS NOT OLD.seed OR OLD.phase<>'sealed' OR NEW.phase<>'active'
BEGIN SELECT RAISE(ABORT,'immutable-cutover'); END;
CREATE TRIGGER isolated_local_cutover_no_delete BEFORE DELETE ON isolated_local_foot_cutover
BEGIN SELECT RAISE(ABORT,'immutable-cutover'); END;
-- Freeze actual legacy physical/actor/world sources immediately when the
-- sealed row commits, even if an in-flight legacy application ignores it.
-- Ordinary login/session tables are not the physical-state writer.
CREATE TRIGGER local_cutover_world63_bus_motion_insert BEFORE INSERT ON world63_bus_motion
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_motion_update BEFORE UPDATE ON world63_bus_motion
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_motion_delete BEFORE DELETE ON world63_bus_motion
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_confirmed_bus_rides_insert BEFORE INSERT ON world63_confirmed_bus_rides
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_confirmed_bus_rides_update BEFORE UPDATE ON world63_confirmed_bus_rides
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_confirmed_bus_rides_delete BEFORE DELETE ON world63_confirmed_bus_rides
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_wait_insert BEFORE INSERT ON world63_bus_wait
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_wait_update BEFORE UPDATE ON world63_bus_wait
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_wait_delete BEFORE DELETE ON world63_bus_wait
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_vehicle_frames_insert BEFORE INSERT ON world63_bus_vehicle_frames
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_vehicle_frames_update BEFORE UPDATE ON world63_bus_vehicle_frames
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_vehicle_frames_delete BEFORE DELETE ON world63_bus_vehicle_frames
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_surfaces_insert BEFORE INSERT ON world63_bus_surfaces
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_surfaces_update BEFORE UPDATE ON world63_bus_surfaces
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_surfaces_delete BEFORE DELETE ON world63_bus_surfaces
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_board_evidence_insert BEFORE INSERT ON world63_bus_board_evidence
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_board_evidence_update BEFORE UPDATE ON world63_bus_board_evidence
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_board_evidence_delete BEFORE DELETE ON world63_bus_board_evidence
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_arrival_windows_insert BEFORE INSERT ON world63_bus_arrival_windows
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_arrival_windows_update BEFORE UPDATE ON world63_bus_arrival_windows
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_bus_arrival_windows_delete BEFORE DELETE ON world63_bus_arrival_windows
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_birth_motion_origin_insert BEFORE INSERT ON world63_birth_motion_origin
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_birth_motion_origin_update BEFORE UPDATE ON world63_birth_motion_origin
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_world63_birth_motion_origin_delete BEFORE DELETE ON world63_birth_motion_origin
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_society_world_insert BEFORE INSERT ON society_world
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_society_world_update BEFORE UPDATE ON society_world
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_society_world_delete BEFORE DELETE ON society_world
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_society_entities_insert BEFORE INSERT ON society_entities
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_society_entities_update BEFORE UPDATE ON society_entities
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_society_entities_delete BEFORE DELETE ON society_entities
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_society_receipts_insert BEFORE INSERT ON society_receipts
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_society_receipts_update BEFORE UPDATE ON society_receipts
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_society_receipts_delete BEFORE DELETE ON society_receipts
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_users_insert BEFORE INSERT ON users
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_users_update BEFORE UPDATE ON users
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_users_delete BEFORE DELETE ON users
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_shop_admins_insert BEFORE INSERT ON shop_admins
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_shop_admins_update BEFORE UPDATE ON shop_admins
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
CREATE TRIGGER local_cutover_shop_admins_delete BEFORE DELETE ON shop_admins
WHEN EXISTS(SELECT 1 FROM isolated_local_foot_cutover WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'local-foot-authority'); END;
