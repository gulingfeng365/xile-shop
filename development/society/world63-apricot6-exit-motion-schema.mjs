// Offline-only extension to apricot6AtomicSeatIsolatedDDL. Never install
// this in the official Worker or copy the fixture cursor into production.
export const apricot6ExitMotionIsolatedDDL=`
CREATE TABLE world63_apricot6_exit_commit (
 seat_id TEXT PRIMARY KEY REFERENCES world63_apricot6_active_seats(receipt_id),
 frame_revision INTEGER NOT NULL CHECK(frame_revision>=0),
 motion_ms INTEGER NOT NULL CHECK(motion_ms>=0)
);
CREATE TABLE world63_apricot6_exit_motion (
 uid TEXT PRIMARY KEY REFERENCES users(id),
 cid TEXT NOT NULL,
 generation INTEGER NOT NULL CHECK(generation>0),
 world_epoch TEXT NOT NULL,
 topology_version TEXT NOT NULL,
 seat_id TEXT NOT NULL REFERENCES world63_apricot6_active_seats(receipt_id),
 vehicle_id TEXT NOT NULL CHECK(vehicle_id='apricot-north-bus:06'),
 boarded_cycle INTEGER NOT NULL CHECK(boarded_cycle>=0),
 arrival_cycle INTEGER NOT NULL CHECK(arrival_cycle IN (boarded_cycle,boarded_cycle+1)),
 stop TEXT NOT NULL,
 clock_revision INTEGER NOT NULL CHECK(clock_revision>=0),
 motion_ms INTEGER NOT NULL CHECK(motion_ms>=0),
 world_ms INTEGER NOT NULL CHECK(world_ms>=0),
 frame_revision INTEGER NOT NULL CHECK(frame_revision>=0),
 locomotion TEXT NOT NULL CHECK(locomotion IN ('seated','street-foot')),
 landing_x REAL,
 landing_y REAL,
 exit_commit_id TEXT REFERENCES world63_apricot6_exit_commit(seat_id) DEFERRABLE INITIALLY DEFERRED,
 CHECK ((locomotion='seated' AND exit_commit_id IS NULL AND landing_x IS NULL AND landing_y IS NULL)
   OR (locomotion='street-foot' AND exit_commit_id IS NOT NULL AND exit_commit_id=seat_id
       AND landing_x IS NOT NULL AND landing_y IS NOT NULL))
);
CREATE TRIGGER world63_apricot6_commit_exit
 AFTER UPDATE OF exit_commit_id ON world63_apricot6_exit_motion
 WHEN OLD.locomotion='seated' AND NEW.locomotion='street-foot' AND NEW.exit_commit_id IS NOT NULL
BEGIN
 UPDATE world63_apricot6_active_seats SET revoked_motion_ms=NEW.motion_ms
  WHERE receipt_id=NEW.seat_id AND uid=NEW.uid AND cid=NEW.cid AND generation=NEW.generation
   AND world_epoch=NEW.world_epoch AND topology_version=NEW.topology_version
   AND service_cycle=NEW.boarded_cycle AND vehicle_id=NEW.vehicle_id
   AND revoked_motion_ms IS NULL;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'isolated exit requires original active seat') END;
 INSERT INTO world63_apricot6_exit_commit(seat_id,frame_revision,motion_ms)
  VALUES (NEW.seat_id,NEW.frame_revision,NEW.motion_ms);
END;
`;
