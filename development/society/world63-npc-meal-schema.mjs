// Independent server owners publish the visit and the resident's decision.
// Checkout can read these records but never creates either of them. A new
// observation supersedes older ones even within the same simulation tick.
const immutable=(table,duplicate)=>[
 `CREATE TRIGGER ${table}_insert BEFORE INSERT ON ${table} WHEN EXISTS(
    SELECT 1 FROM ${table} WHERE ${duplicate})
   BEGIN SELECT RAISE(ABORT,'npc_meal_evidence_duplicate'); END`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER ${table}_${op} BEFORE ${op} ON ${table}
   BEGIN SELECT RAISE(ABORT,'npc_meal_evidence_immutable'); END`)
];
export const mealEvidenceDDL=[
 `CREATE TABLE npc_after_work_steps(
   reservation_id TEXT NOT NULL,step INTEGER NOT NULL CHECK(step>0),
   phase TEXT NOT NULL CHECK(phase IN ('approaching','counter','leaving','landing')),
   x REAL NOT NULL,y REAL NOT NULL,world_ms INTEGER NOT NULL,visit_id TEXT UNIQUE,
   principal_key TEXT NOT NULL REFERENCES society_npc_economic_principals(principal_key),
   world_version INTEGER NOT NULL,PRIMARY KEY(reservation_id,step),
   CHECK((phase='counter')=(visit_id IS NOT NULL))) STRICT`,
 ...immutable('npc_after_work_steps','(reservation_id=NEW.reservation_id AND step=NEW.step) OR visit_id=NEW.visit_id'),
 `CREATE TABLE npc_meal_visits(
   visit_id TEXT NOT NULL PRIMARY KEY CHECK(length(trim(visit_id)) BETWEEN 1 AND 160),
   principal_key TEXT NOT NULL REFERENCES society_npc_economic_principals(principal_key),
   seq INTEGER NOT NULL CHECK(seq>0),member_revision INTEGER NOT NULL,
   attendance_proof TEXT NOT NULL,assignment_id TEXT NOT NULL,site_id TEXT NOT NULL,
   firm_key TEXT NOT NULL,firm_revision INTEGER NOT NULL,world_version INTEGER NOT NULL,
   world_ms INTEGER NOT NULL,present INTEGER NOT NULL CHECK(present IN (0,1)),
   UNIQUE(principal_key,seq)) STRICT`,
 ...immutable('npc_meal_visits','visit_id=NEW.visit_id OR (principal_key=NEW.principal_key AND seq=NEW.seq)'),
 `CREATE TABLE npc_meal_decisions(
   receipt_id TEXT NOT NULL PRIMARY KEY CHECK(length(trim(receipt_id)) BETWEEN 1 AND 160),
   visit_id TEXT NOT NULL UNIQUE REFERENCES npc_meal_visits(visit_id),
   principal_key TEXT NOT NULL REFERENCES society_npc_economic_principals(principal_key),
   price INTEGER NOT NULL CHECK(price>0),consent INTEGER NOT NULL CHECK(consent IN (0,1))) STRICT`,
 ...immutable('npc_meal_decisions','receipt_id=NEW.receipt_id OR visit_id=NEW.visit_id'),
 `CREATE TABLE npc_meal_revocations(
   receipt_id TEXT NOT NULL PRIMARY KEY REFERENCES npc_meal_decisions(receipt_id)) STRICT`,
 ...immutable('npc_meal_revocations','receipt_id=NEW.receipt_id'),
 `CREATE VIEW npc_meal_current_counter AS
   SELECT d.receipt_id,d.price,v.principal_key,v.firm_key,v.firm_revision,v.world_version,v.world_ms
   FROM npc_meal_decisions d JOIN npc_meal_visits v USING(visit_id,principal_key)
   JOIN society_npc_economic_principals p USING(principal_key)
   JOIN society_pop_members m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.ordinal=p.ordinal
    AND m.cid=p.cid AND m.generation=p.generation AND m.revision=v.member_revision
   JOIN society_world w ON w.singleton=1 AND w.version=v.world_version AND json_extract(w.body,'$.now')=v.world_ms
   JOIN society_entities f ON f.kind='firms' AND f.entity_id=v.firm_key AND f.revision=v.firm_revision
   WHERE d.consent=1 AND v.present=1
    AND v.attendance_proof=json_extract(m.current_json,'$.attendance.proofReceipt')
    AND v.site_id=json_extract(m.current_json,'$.attendance.siteId')
    AND v.assignment_id=json_extract(m.current_json,'$.occupation.assignmentId')
    AND NOT EXISTS(SELECT 1 FROM npc_meal_visits newer WHERE newer.principal_key=v.principal_key AND newer.seq>v.seq)
    AND NOT EXISTS(SELECT 1 FROM npc_meal_revocations revoked WHERE revoked.receipt_id=d.receipt_id)`
];
export const mealEvidenceRollbackDDL=[
 'DROP TABLE IF EXISTS npc_after_work_steps','DROP TRIGGER IF EXISTS npc_meal_guard','DROP VIEW IF EXISTS npc_meal_current_counter',
 'DROP TABLE IF EXISTS npc_meal_revocations','DROP TABLE IF EXISTS npc_meal_decisions','DROP TABLE IF EXISTS npc_meal_visits'
];

// Only included in an explicitly selected fresh test schema. This additional
// guard does not replace society_guard or the typed bank reconciliation.
export const mealGuard=`CREATE TRIGGER npc_meal_guard BEFORE INSERT ON society_receipts
WHEN NEW.command='npc-meal' BEGIN
 SELECT RAISE(ABORT,'npc_meal_conflict') WHERE NOT EXISTS(
 SELECT 1 FROM society_npc_economic_authorizations a
 JOIN society_npc_economic_principals p ON p.principal_key=a.principal_key
 JOIN society_world w ON w.singleton=1 AND json_extract(w.body,'$.now')=NEW.world_ms
 JOIN society_pop_members m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.ordinal=p.ordinal
 JOIN society_pop_events e ON e.epoch_id=p.epoch_id AND e.epoch_at=p.epoch_at AND e.ordinal=p.ordinal
  AND e.request_id=m.last_request AND e.cid=p.cid AND e.generation=p.generation AND e.event_type='attendance'
  AND e.proof_id=json_extract(m.current_json,'$.attendance.proofReceipt')
 JOIN npc_meal_current_counter c ON c.receipt_id=substr(a.proof_id,10)
  AND a.proof_id='npc-meal:'||c.receipt_id AND c.principal_key=a.principal_key AND c.price=-NEW.delta
  AND c.firm_key=a.firm_key AND c.firm_revision=a.firm_revision
  AND c.world_version=a.world_version AND c.world_ms=a.world_ms
 WHERE a.principal_key=NEW.actor AND a.request_id=NEW.request_id AND a.kind='npc-meal'
  AND NEW.request_id='meal:'||CAST((NEW.world_ms+28800000)/86400000 AS INTEGER)
  AND json_extract(m.current_json,'$.attendance.duty')='off-duty'
  AND json_extract(m.current_json,'$.attendance.assignmentId')=json_extract(m.current_json,'$.occupation.assignmentId')
  AND json_extract(m.current_json,'$.attendance.siteId') IS NOT NULL
  AND json_extract(a.firm_old,'$.sector')=6 AND json_extract(a.firm_old,'$.open')=1
  AND NOT coalesce(json_extract(a.firm_old,'$.sealed'),0)
  AND json_type(a.firm_old,'$.stock')='integer' AND json_extract(a.firm_old,'$.stock')>0
  AND json_type(a.firm_old,'$.cash')='integer'
  AND NEW.delta=-(CASE WHEN coalesce(json_extract(a.firm_old,'$.owner'),0) NOT IN (0,'') THEN 27 ELSE 18 END
   +CASE WHEN coalesce(json_extract(a.firm_old,'$.freight'),0) NOT IN (0,'')
     OR coalesce(json_extract(a.firm_old,'$.received'),0) NOT IN (0,'') THEN 3 ELSE 0 END
   +CASE WHEN json_extract(a.firm_old,'$.stock')<3 THEN 6
    WHEN json_extract(a.firm_old,'$.stock')>=14 AND json_extract(a.firm_old,'$.cash')>6200 THEN -3 ELSE 0 END)
  AND a.actor_next=json_set(a.actor_old,'$.lastMealDay',CAST((NEW.world_ms+28800000)/86400000 AS INTEGER))
  AND coalesce(json_extract(a.actor_old,'$.lastMealDay'),-1)<CAST((NEW.world_ms+28800000)/86400000 AS INTEGER)
  AND a.firm_next=json_set(a.firm_old,'$.stock',json_extract(a.firm_old,'$.stock')-1,
   '$.cash',json_extract(a.firm_old,'$.cash')-NEW.delta,'$.lastCustomer',json_extract(w.body,'$.tick'))
  AND EXISTS(SELECT 1 FROM society_npc_economic_authorizations wage
   JOIN society_receipts r ON r.actor=wage.principal_key AND r.request_id=wage.request_id
   WHERE wage.principal_key=a.principal_key AND wage.member_revision=m.revision AND wage.firm_key=a.firm_key
   AND wage.kind='npc-wage' AND r.command=wage.kind AND r.delta=wage.delta AND r.delta>0)
 );
END`;
