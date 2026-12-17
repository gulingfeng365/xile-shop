import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {actorVitals,applyVitalEvent,applyVitalProtection} from './vitals.mjs';
import {assetCondition,planAssetWear,initializeAssetWear} from './asset-wear.mjs';

const clock={worldMs:41000,paused:false,revision:4,rate:50};
const car={city:14,plate:'芙·00003',model:7,condition:87,deliveries:12,paid:12500,
 invoice:{retail:12000},income:32};
const bound=initializeAssetWear(car,'vehicle','fleet:fixture-0003');
const e={eventId:'motion:440',worldMs:40500,actorCid:'cid-01',scope:'world63',source:'motion',
 kind:'wear',assetId:bound.wearKey,assetKind:'vehicle',expectedRevision:0,points:24};
const gear={inventoryId:'fixture:shield',owner:'uid-01',maxDurability:18,durability:18};
const repair={...e,expectedRevision:1,eventId:'repair:449',worldMs:41000,kind:'repair',
 source:'workshop',points:17,quoteId:'quote-01',settlementId:'settle-01'};
const quote={quoteId:repair.quoteId,settlementId:repair.settlementId,expectedRevision:1,
 scope:e.scope,assetId:e.assetId,assetKind:'vehicle',actorCid:e.actorCid,validFrom:40800,validThrough:41500,
 points:repair.points,payerUid:'uid-01',workshopAccount:'firm-175',amount:300};
const wear=(rec=bound,event=e)=>planAssetWear(rec,event,{clock});
const service=(rec,override={})=>planAssetWear(rec,repair,{clock,quote,...override});

test('wear updates the existing fleet condition field, never changes title, fare or price',()=>{
 const r=wear();
 assert.equal(r.ok,true);
 assert.equal(r.record.condition,63);
 assert.deepEqual(assetCondition(r.record,'vehicle'),{points:63,max:100,unusable:false});
 assert.equal(r.record.wearKey,bound.wearKey);
 assert.equal(r.record.wearRevision,1);
 assert.equal(r.record.plate,car.plate);
 assert.equal(r.record.invoice,car.invoice);
 assert.equal(r.record.income,car.income);
 assert.equal(car.condition,87);
 assert.equal(r.debit,null);
 assert.equal(r.receipt.before,87);
 assert.equal(r.receipt.after,63);
 const next=wear(r.record,{...e,eventId:'motion:441',expectedRevision:1,points:75});
 assert.equal(next.record.condition,0);
 assert.equal(assetCondition(next.record,'vehicle').unusable,true);
 assert.throws(()=>initializeAssetWear(bound,'vehicle',bound.wearKey),TypeError);
});

test('same physical vehicle keeps its condition and key when a server reissues its plate',()=>{
 const r=wear();
 const resale={...r.record,plate:'联·02122',city:18};
 const after=wear(resale,{...e,eventId:'motion:446',expectedRevision:1,points:1,worldMs:40600});
 assert.equal(after.record.condition,62);
 assert.equal(after.record.wearKey,r.record.wearKey);
 const replacement=initializeAssetWear({...car,plate:resale.plate},'vehicle','fleet:replacement');
 const wrong=wear(replacement,{...e,expectedRevision:0});
 assert.equal(wrong.reason,'asset-not-bound');
 assert.equal(wrong.record,replacement);
 assert.equal(wear(car).reason,'asset-not-bound');
});

test('exact receipt retry does not lose new wear; mismatched fingerprints are refused',()=>{
 const r=wear();
 const newEvent={...e,eventId:'motion:441',expectedRevision:1,points:9};
 const next=wear(r.record,newEvent);
 const retry=planAssetWear(next.record,{points:24,...e},{clock,receipt:r.receipt});
 assert.equal(retry.replay,true);
 assert.equal(retry.record,next.record);
 assert.equal(retry.record.condition,54);
 assert.equal(retry.debit,null);
 const conflict=planAssetWear(next.record,{...e,points:23},{clock,receipt:r.receipt});
 assert.equal(conflict.reason,'event-id-conflict');
});

test('one vital hit coordinates exact protection wear without charging actor twice',()=>{
 const protectedActor={fitness:50};
 const inventory=initializeAssetWear(gear,'gear',gear.inventoryId);
 applyVitalProtection(protectedActor,{key:gear.inventoryId,durability:18,max:18});
 const actor=applyVitalEvent(protectedActor,{kind:'contact',strength:50,points:11});
 const protectionWear=actor.before.protection.durability-actor.after.protection.durability;
 const gearEvent={...e,source:'equipment',assetKind:'gear',assetId:inventory.wearKey,
  eventId:'motion:440:gear',points:protectionWear};
 const result=wear(inventory,gearEvent);
 assert.equal(result.ok,true);
 assert.equal(result.record.durability,actor.after.protection.durability);
 assert.equal(actorVitals(protectedActor).health,100);
 assert.equal(result.record.owner,gear.owner);
 assert.equal(result.record.durability,inventory.durability-protectionWear);
 const object=initializeAssetWear({type:'courier-crate',maxDurability:56,durability:48},'object','case:01');
 const item=wear(object,{...e,source:'environment',assetKind:'object',assetId:object.wearKey,points:3});
 assert.equal(item.record.durability,45);
});

test('repairs need exact current quote, unspent settlement and an atomic payment plan',()=>{
 const r=wear();
 assert.equal(service(r.record,{quote:null}).reason,'repair-quote-required');
 assert.equal(service(r.record,{quote:{...quote,expectedRevision:0}}).reason,'repair-quote-required');
 assert.equal(service(r.record,{quote:{...quote,validThrough:40999}}).reason,'repair-quote-required');
 assert.equal(service(r.record,{settlementUsed:true}).reason,'settlement-used');
 const s=service(r.record);
 assert.equal(s.ok,true);
 assert.equal(s.record.condition,80);
 assert.deepEqual(s.debit,{amount:300,payerUid:'uid-01',workshopAccount:'firm-175',
  quoteId:'quote-01',settlementId:'settle-01'});
 const dup=service(s.record,{receipt:s.receipt,settlementUsed:true});
 assert.equal(dup.replay,true);
 assert.equal(dup.debit,null);
});

test('invalid inputs, pause and stale or backdated writes fail closed',()=>{
 assert.equal(wear(bound,{...e,expectedRevision:44}).reason,'stale-asset-revision');
 assert.equal(wear(bound,{...e,source:'client'}).reason,'invalid-event');
 assert.equal(wear(bound,{...e,points:-3}).reason,'invalid-event');
 assert.equal(wear(bound,{...e,points:2.5}).reason,'invalid-event');
 assert.equal(wear(bound,{...e,scope:'/http/body'}).reason,'invalid-event');
 assert.equal(wear(bound,{...e,worldMs:99999}).reason,'world-clock-required');
 assert.equal(planAssetWear(bound,e,{clock:{...clock,paused:true}}).reason,'world-clock-required');
 const r=wear();const old=wear(r.record,{...e,eventId:'motion:000',expectedRevision:1,worldMs:40499});
 assert.equal(old.reason,'late-asset-event');
 assert.equal(old.record,r.record);
});

test('SQLite proof: forced exception restores condition, workshop and payment; retry settles only once',t=>{
 const r=wear(), db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(`CREATE TABLE assets(id TEXT PRIMARY KEY,revision INT,body TEXT);
 CREATE TABLE receipts(scope TEXT,id TEXT,body TEXT,settlement TEXT UNIQUE,PRIMARY KEY(scope,id));
 CREATE TABLE balances(owner TEXT PRIMARY KEY,amount INTEGER CHECK(amount>=0));
 INSERT INTO balances VALUES('uid-01',400),('firm-175',10);`);
 db.prepare('INSERT INTO assets VALUES(?,?,?)').run(r.record.wearKey,r.record.wearRevision,JSON.stringify(r.record));
 const commit=(ev,q=quote)=>{
  db.exec('BEGIN IMMEDIATE');
  try{
   const old=db.prepare('SELECT revision,body FROM assets WHERE id=?').get(ev.assetId);
   const receipt=db.prepare('SELECT body FROM receipts WHERE scope=? AND id=?').get(ev.scope,ev.eventId);
   const used=db.prepare('SELECT 1 FROM receipts WHERE settlement=?').get(ev.settlementId);
   const next=planAssetWear(JSON.parse(old.body),ev,{clock,quote:q,settlementUsed:!!used,receipt:receipt?JSON.parse(receipt.body):null});
   assert.equal(next.ok,true,next.reason);
   if(!next.replay){
    if(next.debit){
     const {amount,payerUid,workshopAccount}=next.debit;
     assert.equal(db.prepare('UPDATE balances SET amount=amount-? WHERE owner=? AND amount>=?').run(amount,payerUid,amount).changes,1);
     assert.equal(db.prepare('UPDATE balances SET amount=amount+? WHERE owner=?').run(amount,workshopAccount).changes,1);
    }
    assert.equal(db.prepare('UPDATE assets SET revision=?,body=? WHERE id=? AND revision=?')
      .run(next.record.wearRevision,JSON.stringify(next.record),ev.assetId,old.revision).changes,1);
    db.prepare('INSERT INTO receipts VALUES(?,?,?,?)').run(ev.scope,ev.eventId,JSON.stringify(next.receipt),next.receipt.settlementId);
   }
   db.exec('COMMIT');return next;
  }catch(err){db.exec('ROLLBACK');throw err}
 };
 const status=()=>({amounts:db.prepare('SELECT amount FROM balances ORDER BY owner').all().map(x=>x.amount),
  condition:JSON.parse(db.prepare('SELECT body FROM assets').get().body).condition,
  receipts:db.prepare('SELECT count(*) n FROM receipts').get().n});
 db.exec("CREATE TEMP TRIGGER gate BEFORE INSERT ON receipts BEGIN SELECT RAISE(ABORT,'repair-injection'); END");
 assert.throws(()=>commit(repair),/repair-injection/);
 assert.deepEqual(status(),{amounts:[10,400],condition:63,receipts:0});
 db.exec('DROP TRIGGER gate');
 assert.equal(commit(repair).replay,false);
 assert.equal(commit(repair).replay,true);
 assert.deepEqual(status(),{amounts:[310,100],condition:80,receipts:1});
 const ev={...repair,eventId:'repair-different-event',expectedRevision:2};
 assert.throws(()=>commit(ev,{...quote, expectedRevision:2}),/settlement-used/);
 assert.deepEqual(status(),{amounts:[310,100],condition:80,receipts:1});
});
