// Additional SQLite development fixture only; intentionally not a Worker
// migration. The existing authorized motion owner would have to maintain this
// row and its exact current monotonic revisions inside the same authority DB.
import {apricot6AtomicSeatIsolatedDDL} from './world63-apricot6-boarding-schema.mjs';

const handoffColumns=`
 handoff_receipt_id TEXT REFERENCES world63_apricot6_boarding_handoffs(receipt_id) DEFERRABLE INITIALLY DEFERRED,
 observed_control_revision INTEGER,
 observed_blocker_revision INTEGER,
 observed_motion_ms INTEGER,
 observed_world_ms INTEGER,
 CHECK(handoff_receipt_id IS NULL OR (
   atomic_seat_id IS NOT NULL AND atomic_seat_id=receipt_id AND handoff_receipt_id=receipt_id
   AND observed_control_revision IS NOT NULL AND observed_control_revision>=0
   AND observed_blocker_revision IS NOT NULL AND observed_blocker_revision>=0
   AND observed_motion_ms IS NOT NULL AND observed_motion_ms>=boarded_motion_ms
   AND observed_world_ms IS NOT NULL AND observed_world_ms>=boarded_world_ms)),
`;
const handoffTriggerBody=`
 UPDATE world63_apricot6_motion_control
  SET locomotion='bus-seat',receipt_id=NEW.receipt_id,
      frame_revision=frame_revision+1,control_revision=control_revision+1
  WHERE NEW.handoff_receipt_id IS NOT NULL AND uid=NEW.uid AND cid=NEW.cid AND generation=NEW.generation
   AND world_epoch=NEW.world_epoch AND topology_version=NEW.topology_version
   AND locomotion='street-foot' AND receipt_id IS NULL
   AND control_revision=NEW.observed_control_revision AND frame_revision=NEW.foot_revision
   AND blocker_revision=NEW.observed_blocker_revision AND clock_revision=NEW.clock_revision
   AND motion_ms=NEW.observed_motion_ms AND world_ms=NEW.observed_world_ms;
 SELECT CASE WHEN NEW.handoff_receipt_id IS NOT NULL AND changes()<>1
  THEN RAISE(ABORT,'boarding lost movement control') END;

 UPDATE world63_apricot6_boarding_feet
  SET x=-1,y=-1,proof_id='retired:'||NEW.receipt_id,foot_revision=foot_revision+1,
      motion_ms=NEW.observed_motion_ms,world_ms=NEW.observed_world_ms
  WHERE NEW.handoff_receipt_id IS NOT NULL AND uid=NEW.uid AND cid=NEW.cid AND generation=NEW.generation
   AND world_epoch=NEW.world_epoch AND topology_version=NEW.topology_version
   AND proof_id=NEW.proof_id AND foot_revision=NEW.foot_revision AND clock_revision=NEW.clock_revision
   AND motion_ms=NEW.boarded_motion_ms AND world_ms=NEW.boarded_world_ms;
 SELECT CASE WHEN NEW.handoff_receipt_id IS NOT NULL AND changes()<>1
  THEN RAISE(ABORT,'boarding lost current foot proof') END;

 INSERT INTO world63_apricot6_boarding_handoffs(receipt_id,controller_revision,frame_revision,blocker_revision)
 SELECT NEW.receipt_id,NEW.observed_control_revision+1,NEW.foot_revision+1,NEW.observed_blocker_revision
 WHERE NEW.handoff_receipt_id IS NOT NULL;
`;
const authorityTables=`
CREATE TABLE world63_apricot6_motion_control(
 uid TEXT PRIMARY KEY REFERENCES users(id),
 cid TEXT NOT NULL,
 generation INTEGER NOT NULL CHECK(generation>0),
 world_epoch TEXT NOT NULL,
 topology_version TEXT NOT NULL,
 locomotion TEXT NOT NULL CHECK(locomotion IN ('street-foot','bus-seat')),
 control_revision INTEGER NOT NULL CHECK(control_revision>=0),
 frame_revision INTEGER NOT NULL CHECK(frame_revision>=0),
 blocker_revision INTEGER NOT NULL CHECK(blocker_revision>=0),
 clock_revision INTEGER NOT NULL CHECK(clock_revision>=0),
 motion_ms INTEGER NOT NULL CHECK(motion_ms>=0),
 world_ms INTEGER NOT NULL CHECK(world_ms>=0),
 receipt_id TEXT REFERENCES world63_apricot6_active_seats(receipt_id),
 CHECK((locomotion='street-foot' AND receipt_id IS NULL) OR (locomotion='bus-seat' AND receipt_id IS NOT NULL))
);
CREATE TABLE world63_apricot6_boarding_handoffs(
 receipt_id TEXT PRIMARY KEY REFERENCES world63_apricot6_active_seats(receipt_id),
 controller_revision INTEGER NOT NULL CHECK(controller_revision>=1),
 frame_revision INTEGER NOT NULL CHECK(frame_revision>=1),
 blocker_revision INTEGER NOT NULL CHECK(blocker_revision>=0)
);
`;

// The whole tagged chain is protected by deferred foreign keys to both seat
// and handoff rows; no successful tagged receipt if this trigger is absent.
export const apricot6MotionHandoffIsolatedDDL=
 apricot6AtomicSeatIsolatedDDL.replace(' CHECK(atomic_seat_id IS NULL OR atomic_seat_id=receipt_id),',
  handoffColumns+' CHECK(atomic_seat_id IS NULL OR atomic_seat_id=receipt_id),')
 .replace(' );\nEND;', ' );\n'+handoffTriggerBody+'END;')+authorityTables;
