// Review-only addition to the #929 compatibility batch. General bank,
// household and NPC triggers are never disabled at runtime.
export const dealerGrants='world63_family_dealer_grants_v1';
export const dealerNotes='world63_family_dealer_notes_v1';
export const dealerMandates='world63_family_dealer_debits_v1';
export const dealerPeriod=30*86400000;
export const dealerPayment="NEW.actor LIKE 'npc-economy:%' AND NEW.command='npc-vehicle-pay'";
const grants=dealerGrants,notes=dealerNotes,debits=dealerMandates;
const journal=(name,where)=>[
 `CREATE TRIGGER ${name}_once BEFORE INSERT ON ${name}
  WHEN EXISTS(SELECT 1 FROM ${name} WHERE ${where}) BEGIN SELECT RAISE(ABORT,'dealer_history'); END`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER ${name}_no_${op} BEFORE ${op} ON ${name}
  BEGIN SELECT RAISE(ABORT,'dealer_history'); END`)
];
const branch="('$.districts['||c.city||'].dealer')";
const amount="json_extract(c.schedule,'$['||c.periods_paid||']')";
const key="('vehicle-pay-'||c.contract||'-'||(c.periods_paid+1))";
const enabled=`COALESCE((SELECT d.enabled FROM ${debits} d WHERE d.contract=c.contract ORDER BY revision DESC LIMIT 1),1)=1`;
const bank=`SELECT 1 FROM ${notes} c JOIN bank_accounts b ON b.npc_principal_key=c.actor AND b.user_id IS NULL
 JOIN society_npc_economic_principals p ON p.principal_key=c.actor AND p.epoch_id=c.epoch_id AND p.epoch_at=c.epoch_at
 JOIN society_pop_members m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.ordinal=p.ordinal
  AND m.cid=p.cid AND m.generation=p.generation AND m.source_kind='generated-npc'
 JOIN society_world w ON w.singleton=1 AND w.version=NEW.version-1 AND json_extract(w.body,'$.now')=NEW.world_ms
 WHERE c.actor=NEW.actor AND c.closed_ms IS NULL AND c.next_ms<=NEW.world_ms AND ${key}=NEW.request_id
  AND ${amount}=-NEW.delta AND NEW.delta<0 AND typeof(NEW.delta)='integer' AND b.frozen=0
  AND b.deposit+NEW.delta BETWEEN c.reserve AND 9007199254740991 AND ${enabled}
  AND json_extract(m.current_json,'$.lifeState')='active' AND m.last_world_ms<=NEW.world_ms
  AND json_extract(p.actor_json,'$.caravan.vehicleInstanceId')=c.vehicle_id
  AND json_type(w.body,${branch})='integer' AND json_extract(w.body,${branch}) BETWEEN 0 AND 9007199254740991+NEW.delta`;
const accountPath=`(SELECT ${branch} FROM ${notes} c WHERE c.actor=NEW.actor AND c.closed_ms IS NULL)`;
export const familyDealerCreditSchema=Object.freeze([
 `CREATE TABLE ${grants}(
  contract TEXT PRIMARY KEY NOT NULL,approval TEXT UNIQUE NOT NULL REFERENCES world63_family_market_v1(approval),
  evidence TEXT UNIQUE NOT NULL,city INTEGER NOT NULL CHECK(city BETWEEN 0 AND 62),
  principal INTEGER NOT NULL CHECK(principal>0),periods INTEGER NOT NULL CHECK(periods BETWEEN 1 AND 60),
  apr_bps INTEGER NOT NULL CHECK(apr_bps BETWEEN 0 AND 1200),floor INTEGER NOT NULL CHECK(floor>=0),
  until_ms INTEGER NOT NULL,issued_version INTEGER NOT NULL)`,
 ...journal(grants,'contract=NEW.contract OR approval=NEW.approval OR evidence=NEW.evidence'),
 `CREATE TABLE ${notes}(
  contract TEXT PRIMARY KEY NOT NULL REFERENCES ${grants}(contract),actor TEXT NOT NULL,request_id TEXT NOT NULL,
  epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,city INTEGER NOT NULL,vehicle_id TEXT NOT NULL,
  opened_ms INTEGER NOT NULL,reserve INTEGER NOT NULL CHECK(reserve>=0),
  schedule TEXT NOT NULL CHECK(json_valid(schedule) AND json_array_length(schedule) BETWEEN 1 AND 60),
  total INTEGER NOT NULL CHECK(total>0),periods_paid INTEGER NOT NULL DEFAULT 0,paid INTEGER NOT NULL DEFAULT 0,
  next_ms INTEGER,closed_ms INTEGER,
  FOREIGN KEY(actor,request_id) REFERENCES world63_family_vehicle_checkout_v1(actor,request_id),
  UNIQUE(actor,request_id))`,
 `CREATE UNIQUE INDEX world63_family_open_dealer_v1 ON ${notes}(actor) WHERE closed_ms IS NULL`,
 `CREATE UNIQUE INDEX world63_family_pledged_v1 ON ${notes}(vehicle_id) WHERE closed_ms IS NULL`,
 `CREATE INDEX world63_family_dealer_due_v1 ON ${notes}(epoch_id,epoch_at,next_ms,contract) WHERE closed_ms IS NULL`,
 `CREATE TRIGGER world63_family_dealer_open_v1 BEFORE INSERT ON ${notes} BEGIN
  SELECT RAISE(ABORT,'dealer_note_duplicate') WHERE EXISTS(SELECT 1 FROM ${notes}
   WHERE contract=NEW.contract OR (actor=NEW.actor AND request_id=NEW.request_id) OR
    (closed_ms IS NULL AND (actor=NEW.actor OR vehicle_id=NEW.vehicle_id)));
  SELECT RAISE(ABORT,'dealer_note_funding') WHERE NOT EXISTS(
   SELECT 1 FROM ${grants} g JOIN world63_family_market_v1 a USING(approval)
    JOIN world63_family_stock_sales_v1 s USING(approval)
    JOIN world63_family_vehicle_checkout_v1 t USING(actor,request_id)
    JOIN world63_family_npc_orders_v1 o ON o.principal_key=s.actor AND o.request_id=s.request_id AND o.approval=a.approval
    JOIN society_receipts r ON r.actor=s.actor AND r.request_id=s.request_id AND r.command='npc-vehicle-buy'
   WHERE g.contract=NEW.contract AND t.actor=NEW.actor AND t.request_id=NEW.request_id AND t.vehicle_id=NEW.vehicle_id
    AND t.epoch_id=NEW.epoch_id AND t.epoch_at=NEW.epoch_at AND g.city=NEW.city AND o.world_ms=NEW.opened_ms
    AND g.until_ms>NEW.opened_ms AND g.issued_version<=o.world_version AND o.charge=t.price-g.principal
    AND r.delta=-o.charge AND o.deposit-o.charge>=NEW.reserve AND NEW.reserve>=json_extract(a.terms,'$.budget.protectedReserve')
    AND json_extract(a.terms,'$.finance.grantRef')=NEW.contract AND json_extract(a.terms,'$.finance.autoDebit')=1
    AND json_array_length(NEW.schedule)=g.periods AND NEW.paid=0 AND NEW.periods_paid=0 AND NEW.closed_ms IS NULL
    AND NEW.next_ms=NEW.opened_ms+${dealerPeriod} AND NEW.total BETWEEN g.principal
     AND g.principal+json_extract(a.terms,'$.finance.maximumInterest')
    AND NEW.total=(SELECT sum(value) FROM json_each(NEW.schedule))
    AND NOT EXISTS(SELECT 1 FROM json_each(NEW.schedule) WHERE type<>'integer' OR value<1));
 END`,
 `CREATE TRIGGER world63_family_dealer_no_delete_v1 BEFORE DELETE ON ${notes}
  BEGIN SELECT RAISE(ABORT,'dealer_note_history'); END`,
 `CREATE TRIGGER world63_family_dealer_keep_v1 BEFORE UPDATE ON ${notes} BEGIN
  SELECT RAISE(ABORT,'dealer_note_invalid_change') WHERE
   ${['contract','actor','request_id','epoch_id','epoch_at','city','vehicle_id','opened_ms','reserve','schedule','total']
    .map(k=>'NEW.'+k+' IS NOT OLD.'+k).join(' OR ')}
   OR OLD.closed_ms IS NOT NULL OR NEW.periods_paid<>OLD.periods_paid+1 OR NOT EXISTS(
    SELECT 1 FROM society_receipts r JOIN society_world w ON w.singleton=1 AND w.version=r.version
     WHERE r.actor=OLD.actor AND r.request_id='vehicle-pay-'||OLD.contract||'-'||NEW.periods_paid
      AND r.command='npc-vehicle-pay' AND r.world_ms>=OLD.next_ms
      AND NEW.paid=OLD.paid-r.delta AND NEW.paid<=OLD.total
      AND -r.delta=json_extract(OLD.schedule,'$['||OLD.periods_paid||']')
      AND NEW.next_ms IS (CASE WHEN NEW.paid<OLD.total THEN OLD.next_ms+${dealerPeriod} END)
      AND NEW.closed_ms IS (CASE WHEN NEW.paid=OLD.total THEN r.world_ms END));
 END`,
 `CREATE TRIGGER world63_family_dealer_hold_v1 BEFORE UPDATE OF actor_json ON society_npc_economic_principals
  WHEN EXISTS(SELECT 1 FROM ${notes} WHERE actor=OLD.principal_key AND closed_ms IS NULL
   AND vehicle_id IS NOT json_extract(NEW.actor_json,'$.caravan.vehicleInstanceId'))
  BEGIN SELECT RAISE(ABORT,'dealer_note_outstanding'); END`,
 `CREATE TABLE ${debits}(contract TEXT NOT NULL REFERENCES ${notes}(contract),revision INTEGER NOT NULL,
   enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),evidence TEXT NOT NULL UNIQUE,PRIMARY KEY(contract,revision))`,
 ...journal(debits,'(contract=NEW.contract AND revision=NEW.revision) OR evidence=NEW.evidence'),
 `CREATE TRIGGER world63_family_dealer_pay_guard_v1 BEFORE INSERT ON society_receipts WHEN ${dealerPayment}
  BEGIN SELECT RAISE(ABORT,'npc_vehicle_debit') WHERE NOT EXISTS(${bank}); END`,
 // Original deposit guard still reconciles to the sum of society_receipts.
 // Debit, dealer balance and schedule move together on this one receipt.
 `CREATE TRIGGER world63_family_dealer_pay_post_v1 AFTER INSERT ON society_receipts WHEN ${dealerPayment} BEGIN
  UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id IS NULL AND npc_principal_key=NEW.actor;
  SELECT RAISE(ABORT,'npc_vehicle_payment') WHERE changes()<>1;
  UPDATE society_world SET version=NEW.version,
   body=json_set(body,${accountPath},json_extract(body,${accountPath})-NEW.delta)
   WHERE singleton=1 AND version=NEW.version-1 AND json_extract(body,'$.now')=NEW.world_ms;
  SELECT RAISE(ABORT,'npc_vehicle_lender') WHERE changes()<>1;
  UPDATE ${notes} SET periods_paid=periods_paid+1,paid=paid-NEW.delta,
   next_ms=CASE WHEN paid-NEW.delta<total THEN next_ms+${dealerPeriod} END,
   closed_ms=CASE WHEN paid-NEW.delta=total THEN NEW.world_ms END
   WHERE actor=NEW.actor AND closed_ms IS NULL;
  SELECT RAISE(ABORT,'npc_vehicle_period') WHERE changes()<>1;
 END`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER world63_family_dealer_pay_keep_${op}_v1 BEFORE ${op} ON society_receipts
  WHEN OLD.command='npc-vehicle-pay' BEGIN SELECT RAISE(ABORT,'dealer_history'); END`),
 `CREATE TRIGGER world63_family_dealer_pay_once_v1 BEFORE INSERT ON society_receipts
  WHEN EXISTS(SELECT 1 FROM society_receipts WHERE actor=NEW.actor AND request_id=NEW.request_id AND command='npc-vehicle-pay')
  BEGIN SELECT RAISE(ABORT,'dealer_history'); END`
]);
