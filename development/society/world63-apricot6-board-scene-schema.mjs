// Isolated only. The engine's same-world motion owner has sole write access
// to the witness row. No request route may supply this row or its revisions.
import {apricot6MotionHandoffIsolatedDDL} from './world63-apricot6-motion-handoff-schema.mjs';
const augmented=apricot6MotionHandoffIsolatedDDL.replace(
 ' handoff_receipt_id TEXT REFERENCES',
 ` platform_consumption_id TEXT REFERENCES world63_apricot6_board_consumptions(receipt_id) DEFERRABLE INITIALLY DEFERRED,
 observation_revision INTEGER,
 observed_ground_revision INTEGER,
 observed_foot_x INTEGER,
 observed_foot_y INTEGER,
 handoff_receipt_id TEXT REFERENCES`
).replace(' CHECK(atomic_seat_id IS NULL OR atomic_seat_id=receipt_id),',
 ` CHECK(platform_consumption_id IS NULL OR (
   platform_consumption_id=receipt_id AND handoff_receipt_id IS NOT NULL AND handoff_receipt_id=receipt_id
   AND observation_revision IS NOT NULL AND observation_revision>=0
   AND observed_ground_revision IS NOT NULL AND observed_ground_revision>=0
   AND observed_foot_x IS NOT NULL AND observed_foot_y IS NOT NULL
   AND observed_motion_ms=boarded_motion_ms AND observed_world_ms=boarded_world_ms)),
 CHECK(atomic_seat_id IS NULL OR atomic_seat_id=receipt_id),`);
if(!augmented.includes(' platform_consumption_id TEXT REFERENCES')||
   !augmented.includes(' CHECK(platform_consumption_id IS NULL OR'))throw new Error('Unexpected isolated boarding schema');

export const apricot6AtomicBoardSceneIsolatedDDL=augmented+`
CREATE TABLE world63_apricot6_board_fences(
 proof_id TEXT PRIMARY KEY,
 uid TEXT NOT NULL REFERENCES users(id),cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),
 world_epoch TEXT NOT NULL,topology_version TEXT NOT NULL,
 route_key TEXT NOT NULL CHECK(route_key='apricot-north-bus:06'),vehicle_id TEXT NOT NULL CHECK(vehicle_id=route_key),
 service_cycle INTEGER NOT NULL CHECK(service_cycle>=0),
 from_stop TEXT NOT NULL,to_stop TEXT NOT NULL CHECK(to_stop<>from_stop),
 foot_x INTEGER NOT NULL,foot_y INTEGER NOT NULL,
 door_side INTEGER NOT NULL CHECK(door_side=1),door_clear INTEGER NOT NULL CHECK(door_clear IN(0,1)),
 clock_revision INTEGER NOT NULL,motion_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL,
 frame_revision INTEGER NOT NULL,control_revision INTEGER NOT NULL,blocker_revision INTEGER NOT NULL,
 ground_revision INTEGER NOT NULL,observation_revision INTEGER NOT NULL,
 valid_from_wall_ms INTEGER NOT NULL,expires_wall_ms INTEGER NOT NULL,
 revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN(0,1)),
 consumed_receipt_id TEXT UNIQUE REFERENCES world63_apricot6_boarding_receipts(receipt_id),
 CHECK(expires_wall_ms>valid_from_wall_ms AND expires_wall_ms-valid_from_wall_ms<=250)
);
CREATE TABLE world63_apricot6_board_consumptions(
 receipt_id TEXT PRIMARY KEY REFERENCES world63_apricot6_boarding_receipts(receipt_id),
 proof_id TEXT NOT NULL UNIQUE REFERENCES world63_apricot6_board_fences(proof_id),
 observation_revision INTEGER NOT NULL CHECK(observation_revision>=0)
);
-- This fixture schema cannot be used by the old unfenced board entry.
CREATE TRIGGER world63_apricot6_require_board_scene BEFORE INSERT ON world63_apricot6_boarding_receipts
 WHEN NEW.platform_consumption_id IS NULL
BEGIN
 SELECT RAISE(ABORT,'boarding scene fence required');
END;
-- The deferred receipt → consumption FK prevents bypassing a missing trigger.
-- Guard and consume the exact proof inside the seat INSERT statement. Any
-- failure rolls back original seat and foot-to-seat handoff as one unit.
CREATE TRIGGER world63_apricot6_consume_board_scene AFTER INSERT ON world63_apricot6_boarding_receipts
 WHEN NEW.platform_consumption_id IS NOT NULL
BEGIN
 UPDATE world63_apricot6_board_fences
 SET consumed_receipt_id=NEW.receipt_id
 WHERE proof_id=NEW.proof_id AND uid=NEW.uid AND cid=NEW.cid AND generation=NEW.generation
   AND world_epoch=NEW.world_epoch AND topology_version=NEW.topology_version
   AND route_key=NEW.route_key AND vehicle_id=NEW.vehicle_id AND service_cycle=NEW.cycle
   AND from_stop=NEW.from_stop AND to_stop=NEW.to_stop
   AND clock_revision=NEW.clock_revision AND motion_ms=NEW.observed_motion_ms AND world_ms=NEW.observed_world_ms
   AND frame_revision=NEW.foot_revision AND control_revision=NEW.observed_control_revision
   AND blocker_revision=NEW.observed_blocker_revision AND ground_revision=NEW.observed_ground_revision
   AND observation_revision=NEW.observation_revision
   AND foot_x=NEW.observed_foot_x AND foot_y=NEW.observed_foot_y
   AND door_side=1 AND door_clear=1 AND revoked=0 AND consumed_receipt_id IS NULL
   AND valid_from_wall_ms<=CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)
   AND expires_wall_ms>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER);
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'boarding scene revoked, expired or superseded') END;
 INSERT INTO world63_apricot6_board_consumptions(receipt_id,proof_id,observation_revision)
  VALUES(NEW.receipt_id,NEW.proof_id,NEW.observation_revision);
END;
`;
