// Candidate only. No install on import, no seeds, no privilege or bank change.
// Reviewed setup and drain/removal belong to the shared release queue.
const keys='world63_family_vehicle_keys_v1',live='world63_family_vehicle_live_v1';
const ends='world63_family_vehicle_ends_v1';

// The existing fleet and parking channels must not write either title,
// start a second ride or copy an active registration. A verified transition
// replaces its own lock in one batch. Leave unrelated actor updates alone.
function lock(event){
 const next=event==='DELETE'?'OLD':'NEW';
 const changed=event==='DELETE'?'1':`(
  json_extract(NEW.body,'$.caravan.vehicleInstanceId')=l.vehicle_id AND l.owner<>NEW.entity_id
  OR (NEW.entity_id IN (l.owner,l.driver) AND (
   prior.body IS NULL OR json_extract(NEW.body,'$.caravan') IS NOT json_extract(prior.body,'$.caravan')
   OR json_type(NEW.body,'$.ride')='object'
   OR (NEW.entity_id=l.driver AND (json_type(NEW.body,'$.work')='object'
    OR json_type(NEW.body,'$.highwayJourney')='object' OR json_type(NEW.body,'$.railJourney')='object'
    OR json_type(NEW.body,'$.metro2Journey')='object' OR json_type(NEW.body,'$.tram')='object')))))`;
 return `CREATE TRIGGER world63_family_vehicle_lock_${event.toLowerCase()}_v1 BEFORE ${event} ON society_entities
 WHEN ${next}.kind='people' BEGIN
 SELECT RAISE(ABORT,'family_vehicle_busy') WHERE EXISTS(
  SELECT 1 FROM ${live} l
  LEFT JOIN society_entities prior ON prior.kind='people' AND prior.entity_id=${next}.entity_id
  WHERE (l.owner=${next}.entity_id OR l.driver=${next}.entity_id
   OR l.vehicle_id=json_extract(${next}.body,'$.caravan.vehicleInstanceId')) AND ${changed});
 END`;
}
export const familyDriveSchema=Object.freeze([
 `CREATE TABLE ${keys}(
  owner TEXT NOT NULL, request TEXT NOT NULL, driver TEXT NOT NULL, vehicle_id TEXT NOT NULL,
  binding TEXT NOT NULL CHECK(json_valid(binding)), expires INTEGER NOT NULL,
  consumed TEXT, PRIMARY KEY(owner,request), FOREIGN KEY(owner,request) REFERENCES society_receipts(actor,request_id))`,
 `CREATE INDEX world63_family_open_keys_v1 ON ${keys}(vehicle_id,driver) WHERE consumed IS NULL`,
 // No copy of a caravan or account. The lock holds a linkage to the original
 // title, the short-lived pickup permit and the last verified motion.
 `CREATE TABLE ${live}(
  vehicle_id TEXT PRIMARY KEY NOT NULL, owner TEXT UNIQUE NOT NULL, driver TEXT UNIQUE NOT NULL,
  grant_request TEXT NOT NULL, stage TEXT NOT NULL CHECK(stage IN ('reserved','driving')),
  seq INTEGER NOT NULL CHECK(seq>=0), detail TEXT NOT NULL CHECK(json_valid(detail)),
  FOREIGN KEY(owner,grant_request) REFERENCES ${keys}(owner,request))`,
 `CREATE TABLE ${ends}(
  driver TEXT NOT NULL, request TEXT NOT NULL, owner TEXT NOT NULL, grant_request TEXT NOT NULL,
  vehicle_id TEXT NOT NULL, finished_ms INTEGER NOT NULL, details TEXT NOT NULL CHECK(json_valid(details)),
  PRIMARY KEY(driver,request), UNIQUE(owner,grant_request),
  FOREIGN KEY(driver,request) REFERENCES society_receipts(actor,request_id),
  FOREIGN KEY(owner,grant_request) REFERENCES ${keys}(owner,request))`,
 `CREATE INDEX world63_family_last_stop_v1 ON ${ends}(driver,finished_ms DESC)`,
 `CREATE TABLE world63_family_vehicle_walk_v1(
  driver TEXT PRIMARY KEY NOT NULL, request TEXT NOT NULL, seq INTEGER NOT NULL CHECK(seq>=0),
  real_ms INTEGER NOT NULL, x INTEGER NOT NULL, y INTEGER NOT NULL, next INTEGER NOT NULL,
  route TEXT NOT NULL CHECK(json_valid(route)),
  FOREIGN KEY(driver,request) REFERENCES ${ends}(driver,request))`,
 // Review this expression index with the population owner. It is never
 // installed implicitly. No household scan in continuous motion updates.
 `CREATE INDEX world63_family_members_at_home_v1 ON society_pop_members(
  epoch_id,epoch_at,json_extract(current_json,'$.household'),ordinal)`,
 `CREATE TRIGGER world63_family_vehicle_identity_v1 BEFORE UPDATE OF kind,entity_id ON society_entities
 WHEN OLD.kind='people' AND (OLD.entity_id<>NEW.entity_id OR OLD.kind<>NEW.kind)
 BEGIN SELECT RAISE(ABORT,'family_vehicle_busy') WHERE EXISTS(
  SELECT 1 FROM ${live} WHERE OLD.entity_id IN (owner,driver)); END`,
 lock('INSERT'),lock('UPDATE'),lock('DELETE')
]);
