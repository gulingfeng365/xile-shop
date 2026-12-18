// Composition for an in-memory SQLite trial, NOT a formal D1 migration.
import {apricot6MotionHandoffIsolatedDDL} from './world63-apricot6-motion-handoff-schema.mjs';
import {apricot6ExitMotionIsolatedDDL} from './world63-apricot6-exit-motion-schema.mjs';

const landingAuthorityColumns=`
ALTER TABLE world63_apricot6_motion_control ADD COLUMN last_landing_x REAL;
ALTER TABLE world63_apricot6_motion_control ADD COLUMN last_landing_y REAL;
`;

const exitFence=`
 control_exit_id TEXT REFERENCES world63_apricot6_control_exits(receipt_id) DEFERRABLE INITIALLY DEFERRED,
 observed_control_revision INTEGER,
 observed_blocker_revision INTEGER,
 CHECK(control_exit_id IS NULL OR (
    exit_commit_id IS NOT NULL AND control_exit_id=exit_commit_id
    AND observed_control_revision IS NOT NULL AND observed_control_revision>=0
    AND observed_blocker_revision IS NOT NULL AND observed_blocker_revision>=0)),
`;
const coherentHandoffTriggerBody=`
 UPDATE world63_apricot6_motion_control
  SET locomotion='street-foot',receipt_id=NULL,
      control_revision=control_revision+1,frame_revision=frame_revision+1,
      last_landing_x=NEW.landing_x,last_landing_y=NEW.landing_y
  WHERE NEW.control_exit_id IS NOT NULL AND uid=NEW.uid AND cid=NEW.cid AND generation=NEW.generation
   AND world_epoch=NEW.world_epoch AND topology_version=NEW.topology_version
   AND locomotion='bus-seat' AND receipt_id=NEW.seat_id
   AND control_revision=NEW.observed_control_revision AND frame_revision=NEW.frame_revision
   AND blocker_revision=NEW.observed_blocker_revision AND clock_revision=NEW.clock_revision
   AND motion_ms=NEW.motion_ms AND world_ms=NEW.world_ms;
 SELECT CASE WHEN NEW.control_exit_id IS NOT NULL AND changes()<>1
  THEN RAISE(ABORT,'isolated exit lost bus-seat controller') END;
 INSERT INTO world63_apricot6_control_exits(receipt_id,controller_revision,frame_revision,blocker_revision)
 SELECT NEW.seat_id,NEW.observed_control_revision+1,NEW.frame_revision+1,NEW.observed_blocker_revision
 WHERE NEW.control_exit_id IS NOT NULL;
`;

export const apricot6CoherentExitIsolatedDDL=apricot6MotionHandoffIsolatedDDL+
 landingAuthorityColumns+
 apricot6ExitMotionIsolatedDDL
  .replace(" CHECK ((locomotion='seated'",exitFence+" CHECK ((locomotion='seated'")
  .replace('VALUES (NEW.seat_id,NEW.frame_revision,NEW.motion_ms);',
   'VALUES (NEW.seat_id,NEW.frame_revision,NEW.motion_ms);\n'+coherentHandoffTriggerBody)+
 `CREATE TABLE world63_apricot6_control_exits (
   receipt_id TEXT PRIMARY KEY REFERENCES world63_apricot6_exit_commit(seat_id),
   controller_revision INTEGER NOT NULL CHECK(controller_revision>=1),
   frame_revision INTEGER NOT NULL CHECK(frame_revision>=1),
   blocker_revision INTEGER NOT NULL CHECK(blocker_revision>=0)
 );`;
