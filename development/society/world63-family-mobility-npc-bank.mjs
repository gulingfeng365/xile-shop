import {familyNpcRoadSchema,roadActor,roadCommand} from './world63-family-mobility-npc-road-schema.mjs';
import {familyDispatchSchema} from './world63-family-mobility-dispatch-schema.mjs';
// Reviewable compatibility delta for #929. No automatic installer.
// The original bank, receipts and typed actor remain the sole sources.
import {familyDealerCreditSchema,dealerPayment} from './world63-family-mobility-credit-schema.mjs';
import {npcParkingSchema,npcParkingPayment} from './world63-family-mobility-parking-schema.mjs';
import {careActor,careCommand,familyCareSchema} from './world63-family-mobility-aftercare-schema.mjs';
import {principalMigrationDDL} from './world63-formal-npc-economy-principal.mjs';
import {familyNpcWindowIndexes} from './world63-family-mobility-lookup.mjs';

export const familyNpcBankReview=Symbol('typed NPC vehicle compatibility review');
const orders='world63_family_npc_orders_v1';
const actor='society_npc_economic_principals';
const purchase="NEW.actor LIKE 'npc-economy:%' AND NEW.command='npc-vehicle-buy'";
const vehicleMoney=[purchase,dealerPayment,roadCommand,npcParkingPayment,careCommand].map(sql=>'('+sql+')').join(' OR ');
const original=name=>principalMigrationDDL.find(sql=>sql.startsWith('CREATE TRIGGER '+name+' '));
const nextActor=(old,car)=>`json_set(${old},'$.caravan',json(${car}))`;
const names=['society_guard','society_post','npc_economic_actor_guard'];
function extend(name){
 const sql=original(name);
 if(name==='society_guard')return sql.replace(' ON society_receipts BEGIN',
  ' ON society_receipts WHEN NOT ('+vehicleMoney+') BEGIN');
 if(name==='society_post')return sql.replace('WHEN NEW.delta!=0 BEGIN',
  'WHEN NEW.delta!=0 AND NOT ('+vehicleMoney+') BEGIN');
 const anchor="SELECT RAISE(ABORT,'npc_actor_ledger') WHERE NEW.actor_revision!=OLD.actor_revision+1 OR NOT EXISTS";
 return sql.replace(anchor,anchor.slice(0,-'NOT EXISTS'.length)+`NOT EXISTS(
  SELECT 1 FROM ${orders} o JOIN society_receipts r ON r.actor=o.principal_key AND r.request_id=o.request_id
  WHERE o.principal_key=OLD.principal_key AND o.actor_revision=OLD.actor_revision
   AND r.command='npc-vehicle-buy' AND r.delta=-o.charge AND r.version=o.world_version+1
   AND r.version=(SELECT version+1 FROM society_world WHERE singleton=1)
   AND o.actor_old=OLD.actor_json AND NEW.actor_json=${nextActor('OLD.actor_json','o.car_json')}
 ) AND NOT ${roadActor} AND NOT ${careActor} AND NOT EXISTS`);
}

const paths=['vehicleInstanceId','plate','vehicleParking.key'];
function conflict(source,column,body,where){
 return paths.map(path=>{
  const field=v=>"json_extract("+v+",'$.caravan."+path+"')";
  return `EXISTS(SELECT 1 FROM ${source} WHERE ${where}
    ${field(column)} IS NOT NULL AND ${field(column)}=${field(body)})`;
 }).join(' OR ');
}
function protect(event){
 return `CREATE TRIGGER world63_family_typed_unique_${event.toLowerCase()}_v1 BEFORE ${event} ON society_entities
  WHEN NEW.kind='people' AND json_type(NEW.body,'$.caravan')='object'
  BEGIN SELECT RAISE(ABORT,'npc_vehicle_occupied') WHERE ${conflict(actor,'actor_json','NEW.body','')}; END`;
}
const tables=[
 ...familyNpcWindowIndexes,...familyDealerCreditSchema,...npcParkingSchema,...familyCareSchema,
 `CREATE TABLE ${orders}(
  principal_key TEXT NOT NULL REFERENCES ${actor}(principal_key),request_id TEXT NOT NULL,
  approval TEXT NOT NULL UNIQUE,world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,
  member_revision INTEGER NOT NULL,member_hash TEXT NOT NULL,actor_revision INTEGER NOT NULL,
  actor_old TEXT NOT NULL CHECK(json_valid(actor_old)),deposit INTEGER NOT NULL,
  charge INTEGER NOT NULL CHECK(charge>0 AND charge<=deposit),
  car_json TEXT NOT NULL CHECK(json_valid(car_json)),arrival TEXT NOT NULL,
  PRIMARY KEY(principal_key,request_id))`,
 `CREATE TRIGGER world63_family_npc_order_once_v1 BEFORE INSERT ON ${orders} BEGIN
  SELECT RAISE(ABORT,'npc_vehicle_duplicate') WHERE EXISTS(SELECT 1 FROM ${orders}
    WHERE approval=NEW.approval OR (principal_key=NEW.principal_key AND request_id=NEW.request_id));
 END`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER world63_family_npc_no_${op}_v1 BEFORE ${op} ON ${orders}
  BEGIN SELECT RAISE(ABORT,'npc_vehicle_history'); END`),
 protect('INSERT'),protect('UPDATE'),
 `CREATE TRIGGER world63_family_npc_title_unique_v1 BEFORE UPDATE OF actor_json ON ${actor}
  WHEN json_type(NEW.actor_json,'$.caravan')='object' AND
   json_extract(OLD.actor_json,'$.caravan') IS NOT json_extract(NEW.actor_json,'$.caravan')
  BEGIN SELECT RAISE(ABORT,'npc_vehicle_conflict') WHERE
   ${conflict('society_entities','body','NEW.actor_json',"kind='people' AND ")} OR
   ${conflict(actor,'actor_json','NEW.actor_json','principal_key<>NEW.principal_key AND ')}; END`,
 `CREATE TRIGGER world63_family_npc_purchase_guard_v1 BEFORE INSERT ON society_receipts WHEN ${purchase} BEGIN
  SELECT RAISE(ABORT,'npc_vehicle_unverified') WHERE NOT EXISTS(
   SELECT 1 FROM ${orders} o JOIN ${actor} p USING(principal_key)
   JOIN bank_accounts b ON b.npc_principal_key=p.principal_key AND b.user_id IS NULL AND b.frozen=0
   JOIN society_pop_members m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.ordinal=p.ordinal
    AND m.cid=p.cid AND m.generation=p.generation AND m.source_kind='generated-npc'
   JOIN society_world w ON w.singleton=1 AND w.version=o.world_version AND json_extract(w.body,'$.now')=o.world_ms
   WHERE o.principal_key=NEW.actor AND o.request_id=NEW.request_id AND o.charge=-NEW.delta
    AND NEW.version=w.version+1 AND NEW.world_ms=o.world_ms AND o.deposit=b.deposit
    AND o.actor_old=p.actor_json AND o.actor_revision=p.actor_revision AND o.member_revision=m.revision
    AND o.member_hash=m.state_hash AND json_extract(m.current_json,'$.lifeState')='active'
    AND json_extract(m.current_json,'$.age')>=18 AND json_extract(p.actor_json,'$.caravan') IS NULL
    AND json_type(o.car_json,'$.vehicleInstanceId')='text' AND json_type(o.car_json,'$.plate')='text'
    AND json_extract(o.car_json,'$.vehicleParking.status')='parked'
    AND json_extract(o.car_json,'$.vehicleParking.kind')='depot'
    AND json_type(o.car_json,'$.vehicleParking.key')='text'
    AND json_type(o.car_json,'$.rentedUntil') IS NULL
    AND NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.actor));
 END`,
 `CREATE TRIGGER world63_family_npc_purchase_post_v1 AFTER INSERT ON society_receipts WHEN ${purchase} BEGIN
  UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id IS NULL AND npc_principal_key=NEW.actor;
  SELECT RAISE(ABORT,'npc_vehicle_bank') WHERE changes()<>1;
  UPDATE ${actor} SET actor_json=${nextActor('actor_json',`(SELECT car_json FROM ${orders} WHERE principal_key=NEW.actor AND request_id=NEW.request_id)`)},
   actor_revision=actor_revision+1 WHERE principal_key=NEW.actor;
  SELECT RAISE(ABORT,'npc_vehicle_title') WHERE changes()<>1;
 END`
];

// Reject a different owner schema twice, including a concurrent change
// between review and D1 batch. There is no generic trigger replacement.
export async function prepareFamilyNpcBank(db,authority){
 if(authority!==familyNpcBankReview)return null;
 const batch=[['CREATE TABLE world63_family_npc_schema_check_v1(n INTEGER NOT NULL CHECK(n=1))']];
 for(const name of names){
  const source=original(name),next=extend(name);
  const sql='SELECT count(*) n FROM sqlite_schema WHERE type=\'trigger\' AND name=? AND sql=?';
  if(!source||next===source||(await db.prepare(sql).bind(name,source).first())?.n!==1)return null;
  batch.push(['INSERT INTO world63_family_npc_schema_check_v1 '+sql,name,source]);
 }
 batch.push(['DROP TABLE world63_family_npc_schema_check_v1']);
 for(const sql of [...tables,...familyNpcRoadSchema,...familyDispatchSchema])batch.push([sql]);
 for(const name of names)batch.push(['DROP TRIGGER '+name],[extend(name)]);
 return batch;
}
