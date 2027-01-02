-- REVIEW ONLY; NOT A MIGRATION. No runtime grant, complete occupancy, or public read API.
-- Scoped observation of original accepted player park and stationary depart transitions only.
CREATE TABLE world63_registered_park_transition_v1(
 epoch_id TEXT NOT NULL CHECK(epoch_id IN('national-initial-world.formal.v1','national-initial-world.formal.v2')),
 epoch_at INTEGER NOT NULL CHECK(epoch_at>0),
 generation INTEGER NOT NULL CHECK(generation>0),
 actor TEXT NOT NULL CHECK(length(actor)>0),
 request_id TEXT NOT NULL CHECK(length(request_id)>0),
 operation TEXT NOT NULL CHECK(operation IN('park','depart')),
 old_status TEXT NOT NULL CHECK(old_status IN('driving','parked','stopped')),
 status TEXT NOT NULL CHECK(status IN('driving','parked','stopped')),
 prior_parking_revision INTEGER NOT NULL CHECK(prior_parking_revision>0),
 parking_revision INTEGER NOT NULL CHECK(parking_revision>1),
 min_x INTEGER NOT NULL,max_x INTEGER NOT NULL,min_y INTEGER NOT NULL,max_y INTEGER NOT NULL,
 unknown_identity INTEGER NOT NULL CHECK(unknown_identity IN(0,1)),
 PRIMARY KEY(epoch_id,epoch_at,generation),
 UNIQUE(actor,request_id),
 CHECK(min_x<=max_x AND min_y<=max_y),
 CHECK(parking_revision=prior_parking_revision+1),
 CHECK((operation='park' AND old_status='driving' AND status IN('parked','stopped')) OR
       (operation='depart' AND old_status IN('parked','stopped') AND status='driving')),
 FOREIGN KEY(actor,request_id) REFERENCES society_receipts(actor,request_id)
) STRICT, WITHOUT ROWID;

-- This new private table cannot write anything outside itself.
-- Monotonic receipt version per epoch, immutable original retained evidence.
-- Never claim the unobserved non-park or NPC source changes are covered.
CREATE TRIGGER world63_registered_park_transition_insert_v1
 BEFORE INSERT ON world63_registered_park_transition_v1
BEGIN
 SELECT RAISE(ABORT,'park-transition-duplicate-or-stale') WHERE EXISTS(
  SELECT 1 FROM world63_registered_park_transition_v1 p
  WHERE (p.actor=NEW.actor AND p.request_id=NEW.request_id)
     OR (p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.generation>=NEW.generation));
 SELECT RAISE(ABORT,'park-transition-original-source-mismatch') WHERE NOT EXISTS(
  SELECT 1 FROM society_receipts r
   JOIN society_world w ON w.singleton=1 AND w.version=r.version
   JOIN society_entities p ON p.kind='people' AND p.entity_id=r.actor AND p.revision=r.version
  WHERE r.actor=NEW.actor AND r.request_id=NEW.request_id AND r.version=NEW.generation AND r.delta=0
   AND json_valid(r.command) AND json_extract(r.command,'$.type')='vehicleParking' AND json_extract(r.command,'$.op')=NEW.operation
   AND (NEW.operation='park' OR (typeof(json_extract(r.command,'$.pickupId'))='text' AND length(json_extract(r.command,'$.pickupId'))>0
     AND json_type(p.body,'$.caravan.vehicleParking.pickup') IS NULL))
   AND json_extract(p.body,'$.caravan.vehicleParking.status')=NEW.status
   AND json_extract(p.body,'$.caravan.vehicleParking.revision')=NEW.parking_revision
   AND typeof(json_extract(p.body,'$.caravan.vehicleParking.pose.x'))='integer'
   AND typeof(json_extract(p.body,'$.caravan.vehicleParking.pose.y'))='integer'
   AND json_extract(p.body,'$.caravan.vehicleParking.pose.x') BETWEEN NEW.min_x AND NEW.max_x
   AND json_extract(p.body,'$.caravan.vehicleParking.pose.y') BETWEEN NEW.min_y AND NEW.max_y
   AND NEW.unknown_identity=CASE WHEN typeof(json_extract(p.body,'$.caravan.vehicleInstanceId'))='text'
    AND length(json_extract(p.body,'$.caravan.vehicleInstanceId'))>0
    AND typeof(json_extract(p.body,'$.generation'))='integer' AND json_extract(p.body,'$.generation')>0 THEN 0 ELSE 1 END
   AND (SELECT request_id FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
    AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=NEW.epoch_id
   AND (SELECT world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
    AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=NEW.epoch_at
 );
END;
CREATE TRIGGER world63_registered_park_transition_no_update_v1
 BEFORE UPDATE ON world63_registered_park_transition_v1
 BEGIN SELECT RAISE(ABORT,'park-transition-immutable'); END;
CREATE TRIGGER world63_registered_park_transition_no_delete_v1
 BEFORE DELETE ON world63_registered_park_transition_v1
 BEGIN SELECT RAISE(ABORT,'park-transition-immutable'); END;
