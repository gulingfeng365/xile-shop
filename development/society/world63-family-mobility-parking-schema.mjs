// The operator may offer an explicitly priced municipal term. A permit,
// a quote and a paid receipt are distinct. No payment creates occupancy.
export const charges='world63_family_parking_fees_v1';
const rights='world63_family_vehicle_rights_v1';
const typed="'npc-vehicle-parking'",personal="'family-vehicle-parking'";
export const npcParkingPayment=`NEW.actor LIKE 'npc-economy:%' AND NEW.command=${typed}`;
const command=field=>`CASE WHEN ${field}.kind='generated-npc' THEN ${typed} ELSE ${personal} END`;
// r is the *latest*, active right in the caller's snapshot. Recheck the
// underlying receipt during use, including in the last write of a batch.
export const parkingSettled=`(json_extract(r.details,'$.monthlyCost')=0 OR EXISTS(
 SELECT 1 FROM ${charges} c JOIN society_receipts t USING(actor,request_id)
 WHERE c.evidence=r.evidence AND c.bill=json_extract(r.details,'$.tariff.bill')
  AND c.amount=json_extract(r.details,'$.tariff.amount') AND t.delta=-c.amount
  AND t.command=${command('c')} AND t.version=c.version AND t.world_ms=c.paid_ms))`;

export const parkingChargeSchema=Object.freeze([
 `CREATE TABLE ${charges}(
  evidence TEXT PRIMARY KEY NOT NULL REFERENCES ${rights}(evidence),
  bill TEXT NOT NULL UNIQUE,actor TEXT NOT NULL,request_id TEXT NOT NULL,consent TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK(kind IN ('player','generated-npc')),
  amount INTEGER NOT NULL CHECK(amount>0),reserve INTEGER NOT NULL CHECK(reserve>=0),
  deposit INTEGER NOT NULL CHECK(deposit BETWEEN amount AND 9007199254740991 AND deposit-amount>=reserve),
  version INTEGER NOT NULL,paid_ms INTEGER NOT NULL,UNIQUE(actor,request_id),
  FOREIGN KEY(actor,request_id) REFERENCES society_receipts(actor,request_id) DEFERRABLE INITIALLY DEFERRED)`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER world63_family_parking_keep_${op}_v1 BEFORE ${op} ON ${charges}
  BEGIN SELECT RAISE(ABORT,'family_parking_history'); END`),
 // Reserve only our command names and request prefix. Ordinary bank,
 // employment and other society transactions remain under their owners.
 `CREATE TRIGGER world63_family_parking_receipt_v1 BEFORE INSERT ON society_receipts
  WHEN NEW.command IN (${personal},${typed}) OR NEW.request_id GLOB 'family-park-*'
  BEGIN SELECT RAISE(ABORT,'family_parking_receipt') WHERE
   EXISTS(SELECT 1 FROM society_receipts WHERE actor=NEW.actor AND request_id=NEW.request_id)
   OR NOT EXISTS(SELECT 1 FROM ${charges} c WHERE c.actor=NEW.actor AND c.request_id=NEW.request_id
    AND NEW.command=${command('c')} AND NEW.delta=-c.amount AND NEW.version=c.version AND NEW.world_ms=c.paid_ms);
  END`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER world63_family_parking_receipt_${op}_v1 BEFORE ${op} ON society_receipts
  WHEN OLD.command IN (${personal},${typed})${op==='UPDATE'?` OR NEW.command IN (${personal},${typed})
    OR NEW.request_id GLOB 'family-park-*'`:''}
  BEGIN SELECT RAISE(ABORT,'family_parking_history'); END`),
 `CREATE TRIGGER world63_family_parking_invoice_v1 BEFORE INSERT ON ${charges} BEGIN
  SELECT RAISE(ABORT,'family_parking_duplicate') WHERE EXISTS(SELECT 1 FROM ${charges}
   WHERE evidence=NEW.evidence OR bill=NEW.bill OR consent=NEW.consent OR (actor=NEW.actor AND request_id=NEW.request_id))
   OR EXISTS(SELECT 1 FROM society_receipts WHERE actor=NEW.actor AND request_id=NEW.request_id);
  SELECT RAISE(ABORT,'family_parking_changed') WHERE NOT EXISTS(
   SELECT 1 FROM ${rights} r JOIN society_pop_members m ON m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at
    AND m.ordinal=r.ordinal AND m.cid=r.cid AND m.generation=r.generation AND m.source_kind=NEW.kind
   JOIN society_world w ON w.singleton=1 AND w.version=NEW.version-1 AND json_extract(w.body,'$.now')=NEW.paid_ms
   WHERE r.evidence=NEW.evidence AND r.domain='parking' AND r.issued_ms<=NEW.paid_ms AND r.until_ms>NEW.paid_ms
    AND r.world_version<=w.version AND json_extract(r.details,'$.monthlyCost')>0
    AND json_extract(r.details,'$.tariff.bill')=NEW.bill AND json_extract(r.details,'$.tariff.payee')='treasury'
    AND json_extract(r.details,'$.tariff.amount')=NEW.amount AND json_extract(r.details,'$.tariff.payBy')>NEW.paid_ms
    AND json_type(w.body,'$.treasury')='integer' AND json_extract(w.body,'$.treasury') BETWEEN 0 AND 9007199254740991-NEW.amount
    AND json_extract(m.current_json,'$.household')=r.household_id AND json_extract(m.current_json,'$.lifeState')='active'
    AND json_extract(m.current_json,'$.age')>=18
    AND NOT EXISTS(SELECT 1 FROM ${rights} n WHERE n.epoch_id=r.epoch_id AND n.epoch_at=r.epoch_at
     AND n.domain=r.domain AND n.resource=r.resource AND n.revision>r.revision)
    AND ((NEW.kind='generated-npc' AND NEW.actor LIKE 'npc-economy:%') OR
     (NEW.kind='player' AND NEW.actor=m.source_key AND NEW.actor NOT LIKE 'npc-economy:%' AND EXISTS(
      SELECT 1 FROM society_entities e JOIN users u ON u.id=e.entity_id JOIN bank_accounts b ON b.user_id=u.id
      WHERE e.kind='people' AND e.entity_id=NEW.actor AND json_extract(e.body,'$.cid')=m.cid
       AND json_extract(e.body,'$.generation')=m.generation AND b.deposit=NEW.deposit AND b.frozen=0))));
 END`,
 // The original society_post owns player debit. The reviewed typed path
 // below allows only the linked NPC order. A failed post rolls back even
 // the initial invoice. A replay cannot credit the treasury a second time.
 `CREATE TRIGGER world63_family_parking_post_v1 AFTER INSERT ON ${charges} BEGIN
  INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms)
   VALUES(NEW.actor,NEW.request_id,${command('NEW')},-NEW.amount,NEW.version,NEW.paid_ms);
  SELECT RAISE(ABORT,'family_parking_balance') WHERE NOT EXISTS(SELECT 1 FROM bank_accounts
   WHERE frozen=0 AND deposit=NEW.deposit-NEW.amount AND
    ((NEW.kind='player' AND user_id=NEW.actor AND npc_principal_key IS NULL)
     OR (NEW.kind='generated-npc' AND user_id IS NULL AND npc_principal_key=NEW.actor)));
  UPDATE society_world SET version=NEW.version,body=json_set(body,'$.treasury',json_extract(body,'$.treasury')+NEW.amount)
   WHERE singleton=1 AND version=NEW.version-1 AND json_extract(body,'$.now')=NEW.paid_ms;
  SELECT RAISE(ABORT,'family_parking_world') WHERE changes()<>1;
 END`
]);

export const npcParkingSchema=Object.freeze([
 `CREATE TRIGGER world63_family_parking_npc_guard_v1 BEFORE INSERT ON society_receipts WHEN ${npcParkingPayment} BEGIN
  SELECT RAISE(ABORT,'npc_parking_authority') WHERE NOT EXISTS(
   SELECT 1 FROM ${charges} c JOIN ${rights} r USING(evidence)
   JOIN society_npc_economic_principals p ON p.principal_key=c.actor AND p.epoch_id=r.epoch_id AND p.epoch_at=r.epoch_at
    AND p.ordinal=r.ordinal AND p.cid=r.cid AND p.generation=r.generation
   JOIN bank_accounts b ON b.npc_principal_key=c.actor AND b.user_id IS NULL AND b.deposit=c.deposit AND b.frozen=0
   JOIN society_world w ON w.singleton=1 AND w.version=NEW.version-1 AND json_extract(w.body,'$.now')=NEW.world_ms
   WHERE c.actor=NEW.actor AND c.request_id=NEW.request_id AND c.kind='generated-npc' AND c.amount=-NEW.delta
    AND c.version=NEW.version AND c.paid_ms=NEW.world_ms AND NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.actor));
 END`,
 `CREATE TRIGGER world63_family_parking_npc_post_v1 AFTER INSERT ON society_receipts WHEN ${npcParkingPayment} BEGIN
  UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id IS NULL AND npc_principal_key=NEW.actor;
  SELECT RAISE(ABORT,'npc_parking_bank') WHERE changes()<>1;
 END`
]);
