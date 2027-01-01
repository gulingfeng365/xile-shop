// Private, reviewed continuation of the original #929 guard. Only the
// named physical title can be serviced or sold. No arbitrary next actor.
export const care='world63_family_npc_care_v1',closed='world63_family_npc_care_posted_v1';
const principal='society_npc_economic_principals';
const commands="('npc-vehicle-sell','npc-vehicle-service','npc-vehicle-insure')";
export const careCommand=`NEW.actor LIKE 'npc-economy:%' AND NEW.command IN ${commands}`;
const seal=(table,duplicates)=>[
 `CREATE TRIGGER ${table}_once BEFORE INSERT ON ${table} WHEN EXISTS(
  SELECT 1 FROM ${table} WHERE ${duplicates}) BEGIN SELECT RAISE(ABORT,'npc_care_duplicate'); END`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER ${table}_keep_${op} BEFORE ${op} ON ${table}
  BEGIN SELECT RAISE(ABORT,'npc_care_history'); END`)
];
const title=(body,k)=>`json_extract(${body},'$.caravan.${k}')`;
const matches=body=>`${title(body,'vehicleInstanceId')}=c.vehicle AND ${title(body,'plate')}=c.plate
 AND ${title(body,'condition')}=c.prior_condition AND ${title(body,'vehicleParking.status')}='parked'
 AND ${title(body,'vehicleParking.revision')}=c.parking_revision AND ${title(body,'vehicleParking.key')}=c.bay
 AND ${title(body,'city')}=c.city AND ${title(body,'rentedUntil')} IS NULL`;
// Service uses the canonical fleet reducer's only allowed condition
// change. Wet or special recovery vehicles do not enter this path.
const next=body=>`CASE c.command WHEN 'npc-vehicle-sell' THEN json_set(${body},'$.caravan',NULL)
 WHEN 'npc-vehicle-service' THEN json_set(${body},'$.caravan.condition',100)
 WHEN 'npc-vehicle-insure' THEN json_set(${body},'$.caravan.insuredUntil',c.insured_until) END`;
export const careActor=`EXISTS(SELECT 1 FROM ${care} c JOIN society_receipts r USING(actor,request_id)
 WHERE c.actor=OLD.principal_key AND c.actor_revision=OLD.actor_revision AND ${matches('OLD.actor_json')}
  AND r.command=c.command AND r.delta=c.delta AND r.version=c.version+1
  AND c.version=(SELECT version FROM society_world WHERE singleton=1) AND NEW.actor_json=${next('OLD.actor_json')})`;
export const careHold=`EXISTS(SELECT 1 FROM ${care} c JOIN ${principal} p ON p.principal_key=c.actor
 WHERE c.request_id=NEW.request_id AND c.hold_hash=NEW.payload_hash AND NEW.kind='hold' AND NEW.source_receipt='direction:hold'
  AND NEW.expected_seq>0 AND NEW.x=NEW.x0 AND NEW.y=NEW.y0
  AND NEW.subject_kind='generated-npc' AND NEW.subject_key=CAST(p.ordinal AS TEXT) AND NEW.cid=p.cid
  AND NEW.generation=p.generation AND NEW.epoch_id=p.epoch_id AND NEW.epoch_at=p.epoch_at
  AND c.version=NEW.world_version AND c.world_ms=NEW.world_ms AND p.actor_revision=c.actor_revision
  AND ${matches('p.actor_json')} AND ${title('p.actor_json','vehicleParking.kind')}='depot')`;
export const familyCareSchema=Object.freeze([
 `CREATE TABLE ${care}(
  actor TEXT NOT NULL REFERENCES ${principal}(principal_key),request_id TEXT NOT NULL,mandate TEXT NOT NULL UNIQUE,
  quote TEXT NOT NULL UNIQUE,command TEXT NOT NULL CHECK(command IN ${commands}),signature TEXT NOT NULL,
  vehicle TEXT NOT NULL,plate TEXT NOT NULL,city INTEGER NOT NULL,prior_condition INTEGER NOT NULL,
  bay TEXT NOT NULL,parking_revision INTEGER NOT NULL,actor_revision INTEGER NOT NULL,
  version INTEGER NOT NULL,world_ms INTEGER NOT NULL,deposit INTEGER NOT NULL,delta INTEGER NOT NULL,
  reserve INTEGER NOT NULL CHECK(reserve>=0),insured_until INTEGER,hold_hash TEXT,
  PRIMARY KEY(actor,request_id),UNIQUE(actor,actor_revision),
  CHECK(deposit+delta BETWEEN reserve AND 9007199254740991),
  CHECK((command='npc-vehicle-sell' AND delta>0) OR (command<>'npc-vehicle-sell' AND delta<0)),
  CHECK((command='npc-vehicle-insure' AND hold_hash IS NULL AND insured_until IS NOT NULL AND insured_until>world_ms)
   OR (command<>'npc-vehicle-insure' AND insured_until IS NULL AND hold_hash IS NOT NULL AND length(hold_hash)=64)))`,
 ...seal(care,'mandate=NEW.mandate OR quote=NEW.quote OR (actor=NEW.actor AND (actor_revision=NEW.actor_revision OR request_id=NEW.request_id))'),
 `CREATE TABLE ${closed}(
  actor TEXT NOT NULL,request_id TEXT NOT NULL,version INTEGER NOT NULL,listing INTEGER,
  PRIMARY KEY(actor,request_id),FOREIGN KEY(actor,request_id) REFERENCES ${care}(actor,request_id),
  FOREIGN KEY(actor,request_id) REFERENCES society_receipts(actor,request_id))`,
 ...seal(closed,'actor=NEW.actor AND request_id=NEW.request_id'),
 `CREATE TRIGGER world63_family_npc_care_check_v1 BEFORE INSERT ON society_receipts WHEN ${careCommand} BEGIN
  SELECT RAISE(ABORT,'npc_care_unauthorized') WHERE NOT EXISTS(
   SELECT 1 FROM ${care} c JOIN ${principal} p ON p.principal_key=c.actor
   JOIN bank_accounts b ON b.npc_principal_key=p.principal_key AND b.user_id IS NULL AND b.frozen=0 AND b.deposit=c.deposit
   JOIN society_world w ON w.singleton=1 AND w.version=c.version AND json_extract(w.body,'$.now')=c.world_ms
   WHERE c.actor=NEW.actor AND c.request_id=NEW.request_id AND c.command=NEW.command AND c.delta=NEW.delta
    AND NEW.version=c.version+1 AND NEW.world_ms=c.world_ms AND p.actor_revision=c.actor_revision
    AND ${matches('p.actor_json')} AND NOT EXISTS(SELECT 1 FROM users WHERE id=c.actor)
    AND NOT EXISTS(SELECT 1 FROM world63_family_vehicle_live_v1 WHERE vehicle_id=c.vehicle OR driver=c.actor OR owner=c.actor)
    AND ((c.command='npc-vehicle-insure' AND ${title('p.actor_json','insuredUntil')}<=c.world_ms) OR
     (c.hold_hash IS NOT NULL AND EXISTS(
      SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=p.epoch_id AND h.epoch_at=p.epoch_at
       AND h.subject_kind='generated-npc' AND h.subject_key=CAST(p.ordinal AS TEXT) AND h.cid=p.cid
       AND h.generation=p.generation AND h.last_request=c.request_id AND h.world_version=c.version
       AND CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN h.real_ms-50 AND h.real_ms+2000))));
 END`,
 `CREATE TRIGGER world63_family_npc_care_post_v1 AFTER INSERT ON society_receipts WHEN ${careCommand} BEGIN
  UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE npc_principal_key=NEW.actor AND user_id IS NULL;
  SELECT RAISE(ABORT,'npc_care_bank') WHERE changes()<>1;
  UPDATE ${principal} SET actor_json=(SELECT ${next('actor_json')} FROM ${care} c
    WHERE c.actor=NEW.actor AND c.request_id=NEW.request_id),actor_revision=actor_revision+1
   WHERE principal_key=NEW.actor;
  SELECT RAISE(ABORT,'npc_care_actor') WHERE changes()<>1;
 END`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER world63_family_npc_care_keep_${op}_v1 BEFORE ${op} ON society_receipts
  WHEN OLD.command IN ${commands} BEGIN SELECT RAISE(ABORT,'npc_care_history'); END`),
 `CREATE TRIGGER world63_family_npc_care_replay_v1 BEFORE INSERT ON society_receipts
  WHEN NEW.request_id GLOB 'family-care-*' AND EXISTS(SELECT 1 FROM society_receipts WHERE actor=NEW.actor AND request_id=NEW.request_id)
  BEGIN SELECT RAISE(ABORT,'npc_care_history'); END`
]);
