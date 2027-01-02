-- CANDIDATE ONLY: not a migration instruction. No deployment, data backfill, or runtime installation.
-- Current R1263 original receipt/entity/world tables remain unchanged.
-- No actual native registered-parking occupancy producer; dormant guards MUST remain.
CREATE TABLE world63_native_freight_bay_allocation_v1 (
 actor TEXT NOT NULL CHECK(length(actor)>0),
 claim_request_id TEXT NOT NULL CHECK(length(claim_request_id)>0),
 actor_cid TEXT NOT NULL CHECK(length(actor_cid)>0),
 actor_generation INTEGER NOT NULL CHECK(actor_generation>0),
 vehicle_instance_id TEXT NOT NULL CHECK(length(vehicle_instance_id)>0),
 plate TEXT NOT NULL CHECK(length(plate)>0),
 purchased_world_ms INTEGER NOT NULL CHECK(purchased_world_ms>=0),
 model INTEGER NOT NULL CHECK(model>=0),
 city INTEGER NOT NULL CHECK(city BETWEEN 0 AND 62),
 tenure TEXT NOT NULL CHECK(tenure IN('rented','owned')),
 tenure_until_world_ms INTEGER NOT NULL CHECK(tenure_until_world_ms>purchased_world_ms),
 district_id TEXT NOT NULL CHECK(length(district_id)>0),
 door_id TEXT NOT NULL CHECK(door_id=('district-'||CAST(city AS TEXT)||'-8')),
 bay_ordinal INTEGER NOT NULL CHECK(bay_ordinal BETWEEN 1 AND 32),
 bay_id TEXT NOT NULL CHECK(bay_id=('bay/'||door_id||'/'||CAST(bay_ordinal AS TEXT))),
 manifest_digest TEXT NOT NULL CHECK(length(manifest_digest)=64 AND manifest_digest NOT GLOB '*[^0-9a-f]*'),
 release_digest TEXT NOT NULL CHECK(length(release_digest)=64 AND release_digest NOT GLOB '*[^0-9a-f]*'),
 epoch_id TEXT NOT NULL CHECK(length(epoch_id)>0),
 epoch_at INTEGER NOT NULL CHECK(epoch_at>0),
 geometry_digest TEXT NOT NULL CHECK(length(geometry_digest)=64 AND geometry_digest NOT GLOB '*[^0-9a-f]*'),
 occupancy_generation INTEGER NOT NULL CHECK(occupancy_generation>0),
 occupancy_receipt_digest TEXT NOT NULL CHECK(length(occupancy_receipt_digest)=64 AND occupancy_receipt_digest NOT GLOB '*[^0-9a-f]*'),
 claim_world_version INTEGER NOT NULL CHECK(claim_world_version>0),
 claim_parking_revision INTEGER NOT NULL CHECK(claim_parking_revision>0),
 pose_x INTEGER NOT NULL,pose_y INTEGER NOT NULL,pose_angle REAL NOT NULL CHECK(pose_angle BETWEEN -6.283185307179586 AND 6.283185307179586),
 release_request_id TEXT, release_world_version INTEGER, release_parking_revision INTEGER,
 PRIMARY KEY(actor,claim_request_id),
 CHECK((release_request_id IS NULL AND release_world_version IS NULL AND release_parking_revision IS NULL)
    OR (release_request_id IS NOT NULL AND length(release_request_id)>0 AND release_request_id<>claim_request_id
        AND release_world_version IS NOT NULL AND release_parking_revision IS NOT NULL
        AND release_world_version>claim_world_version AND release_parking_revision>claim_parking_revision)),
 FOREIGN KEY(actor,claim_request_id) REFERENCES society_receipts(actor,request_id),
 FOREIGN KEY(actor,release_request_id) REFERENCES society_receipts(actor,request_id)
) STRICT;

-- Stable native bay and original vehicle instance remain exclusive across pin/calendar changes.
-- Unknown old identity is NOT converted into an instance by this additive draft.
CREATE UNIQUE INDEX world63_native_freight_bay_one_active_v1
 ON world63_native_freight_bay_allocation_v1(bay_id) WHERE release_request_id IS NULL;
CREATE UNIQUE INDEX world63_native_freight_vehicle_one_active_v1
 ON world63_native_freight_bay_allocation_v1(vehicle_instance_id) WHERE release_request_id IS NULL;
CREATE UNIQUE INDEX world63_native_freight_release_receipt_once_v1
 ON world63_native_freight_bay_allocation_v1(actor,release_request_id) WHERE release_request_id IS NOT NULL;

-- Guard against REPLACE/upsert attempting to replace an existing claim.
-- These only constrain the NEW table, never ordinary saves, title, economy or position tables.
CREATE TRIGGER world63_native_freight_claim_shape_v1 BEFORE INSERT ON world63_native_freight_bay_allocation_v1
BEGIN
 SELECT RAISE(ABORT,'native_freight_claim_duplicate') WHERE
  NEW.release_request_id IS NOT NULL OR EXISTS (
    SELECT 1 FROM world63_native_freight_bay_allocation_v1 b
    WHERE (b.actor=NEW.actor AND b.claim_request_id=NEW.claim_request_id) OR
      (b.release_request_id IS NULL AND (b.bay_id=NEW.bay_id OR b.vehicle_instance_id=NEW.vehicle_instance_id))
  );
 -- Future same-owner batch must already have inserted the genuine original receipt and committed the same entity/head,
 -- then append this projection BEFORE the atomic original D1 batch completes. A separate transaction is forbidden.
 SELECT RAISE(ABORT,'native_freight_claim_source_mismatch') WHERE NOT EXISTS (
  SELECT 1 FROM society_receipts r
  JOIN society_world w ON w.singleton=1 AND w.version=r.version
  JOIN society_entities e ON e.kind='people' AND e.entity_id=r.actor AND e.revision=r.version
  WHERE r.actor=NEW.actor AND r.request_id=NEW.claim_request_id AND r.version=NEW.claim_world_version AND r.delta=0
    AND json_valid(r.command) AND json_extract(r.command,'$.type')='vehicleParking'
    AND json_extract(r.command,'$.op') IN('preparePickup','startArrivalFoot','park')
    AND json_extract(r.command,'$.plate')=NEW.plate AND json_extract(r.command,'$.purchased')=NEW.purchased_world_ms
    AND json_extract(e.body,'$.cid')=NEW.actor_cid AND json_extract(e.body,'$.generation')=NEW.actor_generation
    AND json_extract(e.body,'$.caravan.vehicleInstanceId')=NEW.vehicle_instance_id
    AND json_extract(e.body,'$.caravan.plate')=NEW.plate
    AND json_extract(e.body,'$.caravan.purchased')=NEW.purchased_world_ms
    AND json_extract(e.body,'$.caravan.model')=NEW.model AND json_extract(e.body,'$.caravan.city')=NEW.city
    AND ((NEW.tenure='rented' AND json_extract(e.body,'$.caravan.rentedUntil')=NEW.tenure_until_world_ms)
      OR (NEW.tenure='owned' AND json_type(e.body,'$.caravan.rentedUntil') IS NULL AND
          json_extract(e.body,'$.caravan.insuredUntil')=NEW.tenure_until_world_ms))
    AND json_extract(e.body,'$.caravan.vehicleParking.status')='parked'
    AND json_extract(e.body,'$.caravan.vehicleParking.kind')='depot'
    AND json_extract(e.body,'$.caravan.vehicleParking.key')=NEW.bay_id
    AND json_extract(e.body,'$.caravan.vehicleParking.revision')=NEW.claim_parking_revision
    AND json_extract(e.body,'$.caravan.vehicleParking.pose.x')=NEW.pose_x
    AND json_extract(e.body,'$.caravan.vehicleParking.pose.y')=NEW.pose_y
    AND json_extract(e.body,'$.caravan.vehicleParking.pose.angle')=NEW.pose_angle
 );
END;

-- A release keeps the original claim immutable, requires an accepted original departure receipt.
-- Other title/life/map transitions remain unimplemented and therefore activation blockers, not automatic releases.
CREATE TRIGGER world63_native_freight_release_shape_v1 BEFORE UPDATE ON world63_native_freight_bay_allocation_v1
BEGIN
 SELECT RAISE(ABORT,'native_freight_claim_immutable') WHERE
  OLD.release_request_id IS NOT NULL OR NEW.release_request_id IS NULL OR EXISTS (
    SELECT 1 FROM world63_native_freight_bay_allocation_v1 b WHERE b.actor=OLD.actor AND b.release_request_id=NEW.release_request_id
      AND b.claim_request_id<>OLD.claim_request_id
  ) OR
  NEW.actor IS NOT OLD.actor OR NEW.claim_request_id IS NOT OLD.claim_request_id OR
  NEW.actor_cid IS NOT OLD.actor_cid OR NEW.actor_generation IS NOT OLD.actor_generation OR
  NEW.vehicle_instance_id IS NOT OLD.vehicle_instance_id OR NEW.plate IS NOT OLD.plate OR
  NEW.purchased_world_ms IS NOT OLD.purchased_world_ms OR NEW.model IS NOT OLD.model OR NEW.city IS NOT OLD.city OR
  NEW.tenure IS NOT OLD.tenure OR NEW.tenure_until_world_ms IS NOT OLD.tenure_until_world_ms OR
  NEW.district_id IS NOT OLD.district_id OR NEW.door_id IS NOT OLD.door_id OR NEW.bay_ordinal IS NOT OLD.bay_ordinal OR
  NEW.bay_id IS NOT OLD.bay_id OR NEW.manifest_digest IS NOT OLD.manifest_digest OR NEW.release_digest IS NOT OLD.release_digest OR
  NEW.epoch_id IS NOT OLD.epoch_id OR NEW.epoch_at IS NOT OLD.epoch_at OR NEW.geometry_digest IS NOT OLD.geometry_digest OR
  NEW.occupancy_generation IS NOT OLD.occupancy_generation OR NEW.occupancy_receipt_digest IS NOT OLD.occupancy_receipt_digest OR
  NEW.claim_world_version IS NOT OLD.claim_world_version OR NEW.claim_parking_revision IS NOT OLD.claim_parking_revision OR
  NEW.pose_x IS NOT OLD.pose_x OR NEW.pose_y IS NOT OLD.pose_y OR NEW.pose_angle IS NOT OLD.pose_angle;
 SELECT RAISE(ABORT,'native_freight_release_source_mismatch') WHERE NOT EXISTS (
  SELECT 1 FROM society_receipts r
  JOIN society_world w ON w.singleton=1 AND w.version=r.version
  JOIN society_entities e ON e.kind='people' AND e.entity_id=r.actor AND e.revision=r.version
  WHERE r.actor=NEW.actor AND r.request_id=NEW.release_request_id AND r.version=NEW.release_world_version AND r.delta=0
    AND json_valid(r.command) AND json_extract(r.command,'$.type')='vehicleParking'
    AND json_extract(r.command,'$.op')='depart'
    AND json_extract(r.command,'$.plate')=NEW.plate AND json_extract(r.command,'$.purchased')=NEW.purchased_world_ms
    AND json_extract(e.body,'$.cid')=NEW.actor_cid AND json_extract(e.body,'$.generation')=NEW.actor_generation
    AND json_extract(e.body,'$.caravan.vehicleInstanceId')=NEW.vehicle_instance_id
    AND json_extract(e.body,'$.caravan.plate')=NEW.plate
    AND json_extract(e.body,'$.caravan.purchased')=NEW.purchased_world_ms
    AND json_extract(e.body,'$.caravan.model')=NEW.model AND json_extract(e.body,'$.caravan.city')=NEW.city
    AND json_extract(e.body,'$.caravan.vehicleParking.status')='driving'
    AND json_extract(e.body,'$.caravan.vehicleParking.revision')=NEW.release_parking_revision
 );
END;
CREATE TRIGGER world63_native_freight_no_delete_v1 BEFORE DELETE ON world63_native_freight_bay_allocation_v1
 BEGIN SELECT RAISE(ABORT,'native_freight_history_immutable'); END;

-- These literal blockers are essential. No genuine native registered-parked interval producer,
-- complete authoritative occupancy, native physical classifier or lifecycle owner is installed.
-- Metadata/IDs/hashes in this table alone confer NO authority. Separate owner implementation and
-- specific migration/activation review are mandatory. Do not remove either dormant guard.
CREATE TRIGGER world63_native_freight_owner_unbound_insert_v1 BEFORE INSERT ON world63_native_freight_bay_allocation_v1
 BEGIN SELECT RAISE(ABORT,'native_freight_original_owner_unbound'); END;
CREATE TRIGGER world63_native_freight_owner_unbound_update_v1 BEFORE UPDATE ON world63_native_freight_bay_allocation_v1
 BEGIN SELECT RAISE(ABORT,'native_freight_original_owner_unbound'); END;
