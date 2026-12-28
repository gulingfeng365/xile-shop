// An approved trip never creates an anchor. The original car, formal
// pedestrian, and existing family driving lock remain the only actors.
export const routes='world63_family_npc_journeys_v1',crossings='world63_family_npc_crossings_v1';
export const cancellations='world63_family_npc_road_cancellations_v1';
export const holds='world63_family_npc_pickups_v1';
export const live='world63_family_vehicle_live_v1';
const principals='society_npc_economic_principals',heads='world63_formal_motion_heads';
export const roadCommand="NEW.actor LIKE 'npc-economy:%' AND NEW.command IN ('npc-vehicle-depart','npc-vehicle-park')";
const onFoot=`p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND CAST(p.ordinal AS TEXT)=NEW.subject_key
 AND NEW.subject_kind='generated-npc' AND p.cid=NEW.cid AND p.generation=NEW.generation
 AND j.topology=NEW.topology_hash AND j.vehicle_id=json_extract(p.actor_json,'$.caravan.vehicleInstanceId')
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations WHERE manifest_id=j.manifest_id)`;
export const roadHold=`EXISTS(SELECT 1 FROM ${holds} a JOIN ${routes} j USING(route)
 JOIN ${principals} p ON p.principal_key=j.actor WHERE ${onFoot}
 AND a.request=NEW.request_id AND a.digest=NEW.payload_hash AND NEW.kind='hold'
 AND NEW.source_receipt='direction:hold' AND j.first_ms<=NEW.world_ms AND NEW.world_ms<j.until_ms
 AND json_extract(p.actor_json,'$.caravan.vehicleParking.status')='parked'
 AND json_extract(p.actor_json,'$.caravan.vehicleParking.revision')=j.parking_revision
 AND NOT EXISTS(SELECT 1 FROM ${cancellations} c WHERE c.route=j.route)
 AND NOT EXISTS(SELECT 1 FROM ${crossings} t WHERE t.route=j.route))`;
// The only exception to the walk/hold displacement rule is the exact
// exit point of this just-committed parking receipt in the same batch.
export const roadArrival=`EXISTS(SELECT 1 FROM ${crossings} t JOIN ${routes} j USING(route,actor)
 JOIN ${principals} p ON p.principal_key=j.actor JOIN ${live} l ON l.owner=j.actor AND l.vehicle_id=j.vehicle_id
 JOIN ${heads} h ON h.epoch_id=p.epoch_id AND h.epoch_at=p.epoch_at AND h.subject_kind='generated-npc'
  AND h.subject_key=NEW.subject_key AND h.cid=p.cid AND h.generation=p.generation
 JOIN society_receipts s ON s.actor=t.actor AND s.request_id=t.request
 WHERE ${onFoot} AND NEW.kind='verified-arrival-anchor' AND t.phase='park' AND s.command='npc-vehicle-park'
  AND NEW.expected_seq>=0 AND NEW.request_id=t.request AND NEW.source_receipt=t.request
  AND h.seq=t.foot_seq AND h.seq=NEW.expected_seq AND h.last_request=t.foot_request
  AND h.topology_hash=NEW.topology_hash AND h.x=NEW.x0 AND h.y=NEW.y0
  AND NEW.real_ms=t.real_ms AND NEW.real_ms>h.real_ms AND NEW.world_ms=s.world_ms AND NEW.world_ms>=h.world_ms
  AND NEW.world_version=s.version AND NEW.world_version>=h.world_version
  AND l.stage='driving' AND l.seq=t.step AND l.grant_request='vehicle-out-'||j.route
  AND t.parking=json_extract(p.actor_json,'$.caravan.vehicleParking')
  AND json_extract(t.parking,'$.footHead.receiptId')=NEW.request_id
  AND json_extract(t.parking,'$.footHead.position[0]')=NEW.x AND json_extract(t.parking,'$.footHead.position[1]')=NEW.y)`;
export const roadActor=`EXISTS(SELECT 1 FROM ${crossings} t JOIN society_receipts r
 ON r.actor=t.actor AND r.request_id=t.request JOIN ${routes} j USING(route)
 WHERE t.actor=OLD.principal_key AND t.actor_revision=OLD.actor_revision
  AND j.vehicle_id=json_extract(OLD.actor_json,'$.caravan.vehicleInstanceId')
  AND r.command='npc-vehicle-'||t.phase AND r.delta=0 AND r.version=t.world_version+1
  AND r.version=(SELECT version+1 FROM society_world WHERE singleton=1)
  AND NEW.actor_json=json_set(OLD.actor_json,'$.caravan.vehicleParking',json(t.parking)))`;
function immutable(table,conflict){
 return [`CREATE TRIGGER ${table}_once BEFORE INSERT ON ${table} WHEN EXISTS(SELECT 1 FROM ${table} WHERE ${conflict})
   BEGIN SELECT RAISE(ABORT,'npc_road_duplicate'); END`,
  ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER ${table}_no_${op} BEFORE ${op} ON ${table}
   BEGIN SELECT RAISE(ABORT,'npc_road_history'); END`)];
}
const headJoin=`JOIN ${heads} h ON h.epoch_id=p.epoch_id AND h.epoch_at=p.epoch_at AND h.subject_kind='generated-npc'
 AND h.subject_key=CAST(p.ordinal AS TEXT) AND h.cid=p.cid AND h.generation=p.generation AND h.topology_hash=j.topology`;
export const familyNpcRoadSchema=Object.freeze([
 `CREATE TABLE ${routes}(
  route TEXT PRIMARY KEY NOT NULL,actor TEXT NOT NULL REFERENCES ${principals}(principal_key),
  vehicle_id TEXT NOT NULL,manifest_id TEXT NOT NULL,household_id TEXT NOT NULL,topology TEXT NOT NULL,
  parking_revision INTEGER NOT NULL,origin TEXT NOT NULL,destination TEXT NOT NULL,licence TEXT NOT NULL,permit TEXT NOT NULL,
  first_ms INTEGER NOT NULL,until_ms INTEGER NOT NULL,purpose TEXT NOT NULL,activity TEXT NOT NULL CHECK(json_valid(activity)),
  path TEXT NOT NULL CHECK(json_valid(path) AND json_array_length(path) BETWEEN 1 AND 4096))`,
 `CREATE INDEX world63_family_npc_route_owner_v1 ON ${routes}(actor,parking_revision,first_ms)`,
 ...immutable(routes,'route=NEW.route'),
 `CREATE TABLE ${cancellations}(route TEXT PRIMARY KEY NOT NULL REFERENCES ${routes}(route),evidence TEXT NOT NULL UNIQUE)`,
 ...immutable(cancellations,'route=NEW.route OR evidence=NEW.evidence'),
 `CREATE TABLE ${holds}(request TEXT PRIMARY KEY NOT NULL,route TEXT NOT NULL REFERENCES ${routes}(route),digest TEXT NOT NULL)`,
 ...immutable(holds,'request=NEW.request'),
 `CREATE TABLE ${crossings}(
  actor TEXT NOT NULL,request TEXT NOT NULL,route TEXT NOT NULL REFERENCES ${routes}(route),
  phase TEXT NOT NULL CHECK(phase IN ('depart','park')),actor_revision INTEGER NOT NULL,
  world_version INTEGER NOT NULL,real_ms INTEGER NOT NULL,foot_seq INTEGER NOT NULL,foot_request TEXT NOT NULL,
  step INTEGER NOT NULL,parking TEXT NOT NULL CHECK(json_valid(parking)),
  PRIMARY KEY(actor,request),UNIQUE(route,phase),UNIQUE(actor,actor_revision))`,
 ...immutable(crossings,'(actor=NEW.actor AND (request=NEW.request OR actor_revision=NEW.actor_revision)) OR (route=NEW.route AND phase=NEW.phase)'),
 `CREATE TRIGGER world63_family_npc_transition_guard_v1 BEFORE INSERT ON society_receipts WHEN ${roadCommand} BEGIN
  SELECT RAISE(ABORT,'npc_road_unverified') WHERE NEW.delta<>0 OR NOT EXISTS(
   SELECT 1 FROM ${crossings} t JOIN ${routes} j USING(route,actor) JOIN ${principals} p ON p.principal_key=t.actor
   JOIN society_world w ON w.singleton=1 AND w.version=t.world_version AND json_extract(w.body,'$.now')=NEW.world_ms
   ${headJoin}
   WHERE t.actor=NEW.actor AND t.request=NEW.request_id AND NEW.command='npc-vehicle-'||t.phase
    AND p.actor_revision=t.actor_revision AND NEW.version=w.version+1
    AND j.vehicle_id=json_extract(p.actor_json,'$.caravan.vehicleInstanceId')
    AND h.seq=t.foot_seq AND h.last_request=t.foot_request
    AND json_extract(t.parking,'$.revision')=json_extract(p.actor_json,'$.caravan.vehicleParking.revision')+1
    AND json_extract(t.parking,'$.at')=NEW.world_ms
    AND CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN t.real_ms-50 AND t.real_ms+2000 AND (
     (t.phase='depart' AND NOT EXISTS(SELECT 1 FROM ${cancellations} c WHERE c.route=j.route) AND json_extract(p.actor_json,'$.caravan.vehicleParking.key')=j.origin
      AND json_extract(t.parking,'$.status')='driving' AND t.step=0
      AND h.real_ms>=t.real_ms-2000 AND h.real_ms<=t.real_ms AND h.world_version=t.world_version
      AND json_extract(p.actor_json,'$.caravan.vehicleParking.revision')=j.parking_revision
      AND json_extract(t.parking,'$.pose.x')=json_extract(p.actor_json,'$.caravan.vehicleParking.pose.x')
      AND json_extract(t.parking,'$.pose.y')=json_extract(p.actor_json,'$.caravan.vehicleParking.pose.y')
      AND NOT EXISTS(SELECT 1 FROM ${live} WHERE owner=t.actor OR driver=t.actor OR vehicle_id=j.vehicle_id))
     OR (t.phase='park' AND json_extract(t.parking,'$.status')='parked' AND json_extract(t.parking,'$.key')=j.destination
      AND EXISTS(SELECT 1 FROM ${live} l WHERE l.vehicle_id=j.vehicle_id AND l.owner=t.actor AND l.driver=t.actor
       AND l.stage='driving' AND l.seq=t.step AND l.grant_request='vehicle-out-'||j.route
       AND json_extract(l.detail,'$.trip.motion.pose.x')=json_extract(t.parking,'$.pose.x')
       AND json_extract(l.detail,'$.trip.motion.pose.y')=json_extract(t.parking,'$.pose.y')
       AND json_extract(l.detail,'$.trip.motion.seen')-json_extract(l.detail,'$.trip.motion.stationarySince')>=250))));
 END`,
 `CREATE TRIGGER world63_family_npc_transition_post_v1 AFTER INSERT ON society_receipts WHEN ${roadCommand} BEGIN
  UPDATE ${principals} SET actor_json=json_set(actor_json,'$.caravan.vehicleParking',
   json((SELECT parking FROM ${crossings} WHERE actor=NEW.actor AND request=NEW.request_id))),
   actor_revision=actor_revision+1 WHERE principal_key=NEW.actor;
  SELECT RAISE(ABORT,'npc_road_actor') WHERE changes()<>1;
  UPDATE society_world SET version=NEW.version WHERE singleton=1 AND version=NEW.version-1;
  SELECT RAISE(ABORT,'npc_road_clock') WHERE changes()<>1;
 END`,
 `CREATE TRIGGER world63_family_npc_no_second_foot_v1 BEFORE INSERT ON world63_formal_motion_receipts
  WHEN NEW.subject_kind='generated-npc' AND NEW.kind<>'verified-arrival-anchor' AND EXISTS(
   SELECT 1 FROM ${principals} p JOIN ${live} l ON l.driver=p.principal_key
    WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.ordinal=CAST(NEW.subject_key AS INTEGER))
  BEGIN SELECT RAISE(ABORT,'npc_road_in_car'); END`,
 `CREATE TRIGGER world63_family_npc_no_foot_encounter_v1 BEFORE INSERT ON world63_formal_encounter_receipts
  WHEN EXISTS(SELECT 1 FROM ${principals} p JOIN ${live} l ON l.driver=p.principal_key
   WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.ordinal=NEW.ordinal)
  BEGIN SELECT RAISE(ABORT,'npc_road_in_car'); END`
]);
