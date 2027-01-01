-- ISOLATED SOURCE PROPOSAL ONLY. Never apply to a live database.
-- The #1535 privateGrant identifier is not itself an authority or signature.
-- A separately reviewed actual six-source issuer would need to write grants
-- atomically with its own authority/fence; this proposal has no issuer.
CREATE TABLE world63_bus_atomic_grant_candidate_v1(
 grant_id TEXT PRIMARY KEY,uid TEXT NOT NULL REFERENCES users(id),cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL CHECK(epoch_at>0),topology_hash TEXT NOT NULL CHECK(length(topology_hash)=64),
 geometry_digest TEXT NOT NULL CHECK(length(geometry_digest)=64),world_version INTEGER NOT NULL CHECK(world_version>0),
 committed_world_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL,motion_ms INTEGER NOT NULL CHECK(motion_ms>=0),
 clock_revision INTEGER NOT NULL,surface_version INTEGER NOT NULL,
 op TEXT NOT NULL CHECK(op IN('board','release','recover')),vehicle_id TEXT NOT NULL,route_key TEXT NOT NULL,cycle INTEGER NOT NULL CHECK(cycle>=0),
 scope_vehicle TEXT,surface_route TEXT NOT NULL,surface_cycle INTEGER NOT NULL CHECK(surface_cycle>=0),
 city INTEGER NOT NULL CHECK(city BETWEEN 0 AND 62),min_x INTEGER NOT NULL,max_x INTEGER NOT NULL,min_y INTEGER NOT NULL,max_y INTEGER NOT NULL,
 source_hash TEXT NOT NULL CHECK(length(source_hash)=64),proof_hash TEXT NOT NULL CHECK(length(proof_hash)=64),
 source_digest TEXT NOT NULL CHECK(length(source_digest)=64),seat_source_hash TEXT NOT NULL CHECK(length(seat_source_hash)=64),seat_proof_hash TEXT NOT NULL CHECK(length(seat_proof_hash)=64),
 external_seats TEXT NOT NULL CHECK(json_valid(external_seats) AND json_type(external_seats)='array' AND json_array_length(external_seats)<=64),
 frame_refs TEXT NOT NULL CHECK(json_valid(frame_refs) AND json_type(frame_refs)='array' AND json_array_length(frame_refs) BETWEEN 1 AND 9),
 issued_real_ms INTEGER NOT NULL,expires_real_ms INTEGER NOT NULL,revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN(0,1)),
 CHECK((op='recover' AND scope_vehicle IS NULL) OR (op<>'recover' AND scope_vehicle=vehicle_id)),
 CHECK(min_x<=max_x AND min_y<=max_y AND max_x-min_x<=720 AND max_y-min_y<=720),
 CHECK(committed_world_ms<=world_ms AND expires_real_ms>issued_real_ms AND expires_real_ms-issued_real_ms<=2000)
);
CREATE TABLE world63_bus_atomic_grant_use_candidate_v1(
 grant_id TEXT PRIMARY KEY REFERENCES world63_bus_atomic_grant_candidate_v1(grant_id),
 attempt_id TEXT NOT NULL UNIQUE,lease_id TEXT NOT NULL,receipt_id TEXT NOT NULL,
 op TEXT NOT NULL CHECK(op IN('board','release','recover')),
 write_world_ms INTEGER NOT NULL,write_motion_ms INTEGER NOT NULL,
 state TEXT NOT NULL CHECK(state IN('reserved','consumed')),
 surface_token TEXT NOT NULL,frame_id TEXT NOT NULL
);
CREATE TRIGGER world63_bus_atomic_grant_no_change_v1 BEFORE UPDATE ON world63_bus_atomic_grant_candidate_v1
 BEGIN SELECT RAISE(ABORT,'bus grant immutable') WHERE NOT (OLD.revoked=0 AND NEW.revoked=1 AND (NEW.grant_id,NEW.uid,NEW.cid,NEW.generation,NEW.epoch_id,NEW.epoch_at,NEW.topology_hash,NEW.geometry_digest,NEW.world_version,NEW.committed_world_ms,NEW.world_ms,NEW.motion_ms,NEW.clock_revision,NEW.surface_version,NEW.op,NEW.vehicle_id,NEW.route_key,NEW.cycle,NEW.scope_vehicle,NEW.surface_route,NEW.surface_cycle,NEW.city,NEW.min_x,NEW.max_x,NEW.min_y,NEW.max_y,NEW.source_hash,NEW.proof_hash,NEW.source_digest,NEW.seat_source_hash,NEW.seat_proof_hash,NEW.external_seats,NEW.frame_refs,NEW.issued_real_ms,NEW.expires_real_ms) IS (OLD.grant_id,OLD.uid,OLD.cid,OLD.generation,OLD.epoch_id,OLD.epoch_at,OLD.topology_hash,OLD.geometry_digest,OLD.world_version,OLD.committed_world_ms,OLD.world_ms,OLD.motion_ms,OLD.clock_revision,OLD.surface_version,OLD.op,OLD.vehicle_id,OLD.route_key,OLD.cycle,OLD.scope_vehicle,OLD.surface_route,OLD.surface_cycle,OLD.city,OLD.min_x,OLD.max_x,OLD.min_y,OLD.max_y,OLD.source_hash,OLD.proof_hash,OLD.source_digest,OLD.seat_source_hash,OLD.seat_proof_hash,OLD.external_seats,OLD.frame_refs,OLD.issued_real_ms,OLD.expires_real_ms)); END;
CREATE TRIGGER world63_bus_atomic_grant_no_delete_v1 BEFORE DELETE ON world63_bus_atomic_grant_candidate_v1
 BEGIN SELECT RAISE(ABORT,'bus grant immutable'); END;
-- A successful original write and retained consumption must match exactly.
CREATE TRIGGER world63_bus_atomic_grant_use_transition_v1 BEFORE UPDATE ON world63_bus_atomic_grant_use_candidate_v1
 BEGIN
 SELECT RAISE(ABORT,'bus grant consumption immutable') WHERE OLD.state<>'reserved' OR NEW.state<>'consumed'
 OR (NEW.grant_id,NEW.attempt_id,NEW.lease_id,NEW.receipt_id,NEW.op,NEW.write_world_ms,NEW.write_motion_ms,NEW.surface_token,NEW.frame_id)
 <>(OLD.grant_id,OLD.attempt_id,OLD.lease_id,OLD.receipt_id,OLD.op,OLD.write_world_ms,OLD.write_motion_ms,OLD.surface_token,OLD.frame_id);
 SELECT RAISE(ABORT,'bus grant missing exact original write') WHERE NOT EXISTS(
 SELECT 1 FROM world63_confirmed_bus_rides r JOIN world63_bus_atomic_grant_candidate_v1 g ON g.grant_id=NEW.grant_id
 WHERE r.lease_id=NEW.lease_id AND r.boarding_receipt=NEW.receipt_id
 AND (r.uid,r.cid,r.generation,r.world_epoch,r.route_key,r.vehicle_id,r.cycle,r.geometry_digest)
 =(g.uid,g.cid,g.generation,g.epoch_id||':'||g.epoch_at,g.route_key,g.vehicle_id,g.cycle,g.geometry_digest)
 AND ((NEW.op='board' AND r.delivered_motion_ms IS NULL AND r.boarded_world_ms=NEW.write_world_ms AND r.boarded_motion_ms=NEW.write_motion_ms)
 OR (NEW.op IN('release','recover') AND r.delivered_world_ms=NEW.write_world_ms AND r.delivered_motion_ms=NEW.write_motion_ms))
 );
 END;
-- A failed original write may remove only its uncommitted reservation. If
-- an original write did succeed but finalization was not possible, abort
-- the entire transaction rather than leave the write without consumption.
CREATE TRIGGER world63_bus_atomic_grant_use_delete_v1 BEFORE DELETE ON world63_bus_atomic_grant_use_candidate_v1
 BEGIN
 SELECT RAISE(ABORT,'bus grant use cannot disappear') WHERE OLD.state='consumed' OR EXISTS(
 SELECT 1 FROM world63_confirmed_bus_rides r
 WHERE r.lease_id=OLD.lease_id AND r.boarding_receipt=OLD.receipt_id
 AND ((OLD.op='board' AND r.boarded_world_ms=OLD.write_world_ms AND r.boarded_motion_ms=OLD.write_motion_ms)
 OR (OLD.op IN('release','recover') AND r.delivered_world_ms=OLD.write_world_ms AND r.delivered_motion_ms=OLD.write_motion_ms)));
 END;
-- Block REPLACE/alias writes even with recursive triggers disabled.
CREATE TRIGGER world63_bus_atomic_grant_no_replace_v1 BEFORE INSERT ON world63_bus_atomic_grant_candidate_v1
 WHEN EXISTS(SELECT 1 FROM world63_bus_atomic_grant_candidate_v1 WHERE grant_id=NEW.grant_id)
 BEGIN SELECT RAISE(ABORT,'bus grant immutable'); END;
CREATE TRIGGER world63_bus_atomic_grant_use_insert_v1 BEFORE INSERT ON world63_bus_atomic_grant_use_candidate_v1
 BEGIN SELECT RAISE(ABORT,'bus grant use must reserve once') WHERE NEW.state<>'reserved'
 OR EXISTS(SELECT 1 FROM world63_bus_atomic_grant_use_candidate_v1 WHERE grant_id=NEW.grant_id OR attempt_id=NEW.attempt_id); END;
