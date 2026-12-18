export const apricot6BoardingIsolatedDDL="-- Offline deployment candidate only. The R134 Worker does not install,\n-- expose or populate either table. Only the authoritative movement owner\n-- may refresh the private foot cursor after a validated actual foot step.\n-- In particular neither /presence nor a map-stamped trip may write to it.\nCREATE TABLE world63_apricot6_boarding_feet(\n uid TEXT PRIMARY KEY REFERENCES users(id),\n cid TEXT NOT NULL,\n generation INTEGER NOT NULL CHECK(generation>0),\n world_epoch TEXT NOT NULL,\n topology_version TEXT NOT NULL,\n proof_id TEXT NOT NULL UNIQUE,\n foot_revision INTEGER NOT NULL CHECK(foot_revision>=0),\n clock_revision INTEGER NOT NULL CHECK(clock_revision>=0),\n world_ms INTEGER NOT NULL CHECK(world_ms>=0),\n motion_ms INTEGER NOT NULL CHECK(motion_ms>=0),\n room TEXT NOT NULL CHECK(room='street'),\n locomotion TEXT NOT NULL CHECK(locomotion='foot'),\n x INTEGER NOT NULL,\n y INTEGER NOT NULL\n);\nCREATE TABLE world63_apricot6_boarding_receipts(\n receipt_id TEXT PRIMARY KEY,\n proof_id TEXT NOT NULL UNIQUE,\n uid TEXT NOT NULL REFERENCES users(id),\n cid TEXT NOT NULL,\n generation INTEGER NOT NULL CHECK(generation>0),\n world_epoch TEXT NOT NULL,\n topology_version TEXT NOT NULL,\n clock_epoch TEXT NOT NULL CHECK(clock_epoch='world63-dual-phase-v1'),\n clock_revision INTEGER NOT NULL,\n route_key TEXT NOT NULL CHECK(route_key='apricot-north-bus:06'),\n vehicle_id TEXT NOT NULL CHECK(vehicle_id='apricot-north-bus:06'),\n cycle INTEGER NOT NULL CHECK(cycle>=0),\n from_stop TEXT NOT NULL,\n to_stop TEXT NOT NULL CHECK(to_stop<>from_stop),\n boarded_world_ms INTEGER NOT NULL CHECK(boarded_world_ms>=0),\n boarded_motion_ms INTEGER NOT NULL CHECK(boarded_motion_ms>=0),\n foot_revision INTEGER NOT NULL CHECK(foot_revision>=0),\n arrival_motion_ms REAL NOT NULL CHECK(arrival_motion_ms>boarded_motion_ms),\n fare INTEGER NOT NULL CHECK(fare=0),\n UNIQUE(uid,cid,generation,world_epoch,topology_version,route_key,cycle,from_stop,to_stop)\n);\n";
export const apricot6ActiveSeatIsolatedDDL="-- Held by the trusted vehicle/foot motion owner, not written by refresh.\n-- Explicit reference is required in addition to the first boarding event.\nCREATE TABLE world63_apricot6_active_seats(\n receipt_id TEXT PRIMARY KEY REFERENCES world63_apricot6_boarding_receipts(receipt_id),\n uid TEXT NOT NULL REFERENCES users(id),\n cid TEXT NOT NULL,\n generation INTEGER NOT NULL CHECK(generation>0),\n world_epoch TEXT NOT NULL,\n topology_version TEXT NOT NULL,\n service_cycle INTEGER NOT NULL CHECK(service_cycle>=0),\n vehicle_id TEXT NOT NULL,\n assigned_motion_ms INTEGER NOT NULL CHECK(assigned_motion_ms>=0),\n revoked_motion_ms INTEGER CHECK(revoked_motion_ms>=assigned_motion_ms)\n);\nCREATE UNIQUE INDEX world63_apricot6_active_seat_scope ON world63_apricot6_active_seats(uid,cid,generation,world_epoch)\n WHERE revoked_motion_ms IS NULL;\n";

/** Isolation-only DDL: receipt plus original seat in one statement. The
 * circular deferred FK is intentional: a receipt tagged for seat creation
 * cannot commit if the trigger is absent or fails to produce that seat. */
export const apricot6AtomicSeatIsolatedDDL=
 apricot6BoardingIsolatedDDL.replace("fare INTEGER NOT NULL CHECK(fare=0),",
  "fare INTEGER NOT NULL CHECK(fare=0),\n"+
  " atomic_seat_id TEXT REFERENCES world63_apricot6_active_seats(receipt_id) DEFERRABLE INITIALLY DEFERRED,\n"+
  " CHECK(atomic_seat_id IS NULL OR atomic_seat_id=receipt_id),")+
 apricot6ActiveSeatIsolatedDDL+`
CREATE TRIGGER world63_apricot6_commit_original_seat AFTER INSERT ON world63_apricot6_boarding_receipts
 WHEN NEW.atomic_seat_id IS NOT NULL
BEGIN
 INSERT INTO world63_apricot6_active_seats (
  receipt_id,uid,cid,generation,world_epoch,topology_version,service_cycle,vehicle_id,assigned_motion_ms
 ) VALUES (
  NEW.receipt_id,NEW.uid,NEW.cid,NEW.generation,NEW.world_epoch,NEW.topology_version,NEW.cycle,NEW.vehicle_id,NEW.boarded_motion_ms
 );
END;
`;
