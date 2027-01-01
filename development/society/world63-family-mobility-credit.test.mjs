import assert from 'node:assert/strict';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import {national} from '../../site/city2d-grid.js';
import {quoteCar} from '../../site/city2d-fleet.js';
import {creditFixture,contract,charges} from './world63-family-mobility-credit-fixture.mjs';
import {familyDealerOffice as office,familyDebitOffice,changeDealerDebit,dueNpcInstalments} from './world63-family-mobility-credit.mjs';
import {dealerNotes,dealerPeriod} from './world63-family-mobility-credit-schema.mjs';

async function lifecycle(f){
 const {db}=f;
 const before=await f.read();
 assert.equal((await f.approve()).replayed,false);
 assert.equal((await f.approve()).replayed,true);
 const ticket=await f.stage();
 await f.step(db);
 const sales=await Promise.all([ticket.confirm(),ticket.confirm()]);
 assert.equal(sales.filter(v=>v.replayed).length,1);
 const after=await f.read(),invoice=quoteCar(1);
 assert.deepEqual([after.stock,after.sales,after.posted,after.users,after.players],[1,1,1,0,0]);
 assert.equal(after.deposit,before.deposit-45000);
 assert.equal(after.dealer,before.dealer+invoice.retail-22422);
 assert.equal(after.treasury,before.treasury+invoice.total-invoice.retail);
 const cash=r=>r.deposit+r.dealer+r.treasury;
 assert.equal(cash(after),cash(before));
 assert.ok(JSON.parse(after.car).vehicleInstanceId);
 const debt=await f.debt();
 assert.deepEqual([debt.due,debt.outstanding,debt.paid,debt.nextMs],[false,23206,0,f.q().worldMs+dealerPeriod]);
 await assert.rejects(f.pay(1));
 assert.deepEqual((await dueNpcInstalments(db,await f.pin(),{},office)).items,[]);
 let paid=0;
 for(const [i,amount] of charges.entries()){
  const q=i===0?await f.age(2):i===1?await f.pin():await f.age(i+1);
  const bill=await f.debt();
  assert.equal(bill.overdue,i===0);assert.equal(bill.nextAmount,amount);
  const batch=await dueNpcInstalments(db,q,{limit:1},office);
  assert.equal(batch.items.length,1);assert.equal(batch.items[0].period,i+1);
  assert.equal(batch.next,null);
  if(i===0){
   await assert.rejects(f.pay(2,q));
   await assert.rejects(f.pay(1,{...q,clockRunning:false}));
   await assert.rejects(f.pay(1,{...q,processedClock:{...q.processedClock,paused:true}}));
   await assert.rejects(f.pay(1,{...q,cid:'another'}));
   await assert.rejects(async()=>db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
    .bind(f.principal,'vehicle-pay-'+contract+'-1','npc-vehicle-pay',-1,q.worldVersion+1,q.worldMs).run());
   const instruction={...q,verified:true,consent:true,contract,evidence:'pause',enabled:false,prior:0};
   assert.equal((await changeDealerDebit(db,q,instruction,familyDebitOffice)).revision,1);
   assert.equal((await changeDealerDebit(db,q,instruction,familyDebitOffice)).replayed,true);
   await assert.rejects(f.pay(1,q));
   await changeDealerDebit(db,q,{...instruction,prior:1,evidence:'resume',enabled:true},familyDebitOffice);
   await db.prepare("UPDATE bank_accounts SET frozen=1 WHERE npc_principal_key=?").bind(f.principal).run();
   await assert.rejects(f.pay(1,q));assert.deepEqual({...await f.read()},{...after,version:q.worldVersion});
   await db.prepare("UPDATE bank_accounts SET frozen=0 WHERE npc_principal_key=?").bind(f.principal).run();
  }
  const payments=await Promise.all([f.pay(i+1,q),f.pay(i+1,q)]);
  assert.equal(payments.filter(v=>v.replayed).length,1);
  assert.ok(payments.every(v=>v.delta===-amount));
  assert.equal((await f.pay(i+1)).replayed,true);
  paid+=amount;
  const row=await f.read();
  assert.deepEqual([row.car,row.deposit,row.dealer,row.treasury,cash(row)],
   [after.car,after.deposit-paid,after.dealer+paid,after.treasury,cash(before)]);
  const actual=await f.debt();
  assert.deepEqual([actual.paid,actual.paidPeriods,actual.outstanding],[paid,i+1,23206-paid]);
 }
 const done=await f.debt();
 assert.equal(done.closedMs,(await f.pin()).worldMs);
 assert.equal(done.nextMs,null);
 assert.equal((await dueNpcInstalments(db,await f.pin(),{},office)).items.length,0);
 assert.deepEqual((await db.prepare('PRAGMA foreign_key_check').all()).results,[]);
}
if(national)test('seller-financed NPC registration and six real instalments reconcile dealer, account, title and treasury',async t=>{
 await lifecycle(await creditFixture(t));
});
if(national)test('neither a forecast nor an unfunded / stale mandate can advance cash or write a title',async t=>{
 for(const spec of [{dealerFunds:24421},{terms:{consent:false}},{terms:{autoDebit:false}},
    {terms:{holdTitle:false}},{terms:{maximumInterest:783}},{terms:{aprBps:1300}}]){
  const f=await creditFixture(t,spec),before=await f.read();
  await assert.rejects(f.approve());await assert.rejects(f.stage());
  assert.deepEqual(await f.read(),before);assert.equal(await f.debt(),null);
 }
 const f=await creditFixture(t),before=await f.read();
 await assert.rejects(f.stage());
 await assert.rejects(f.approve({underwritten:false}));
 await assert.rejects(f.approve({principal:100}));
 await f.approve();
 f.e.db.exec("CREATE TRIGGER fail_note BEFORE INSERT ON "+dealerNotes+" BEGIN SELECT RAISE(ABORT,'late'); END");
 await assert.rejects(f.buy(),/late/);assert.deepEqual(await f.read(),before);assert.equal(await f.debt(),null);
});
if(national)test('protected cash, failed final write, forged progress and cross-period retries preserve the original contract',async t=>{
 const noFunds=await creditFixture(t,{amount:50000});
 await noFunds.approve();await noFunds.buy();await noFunds.age(1);
 const original=await noFunds.read();
 assert.equal(original.deposit,5000);
 await assert.rejects(noFunds.pay(1));assert.deepEqual(await noFunds.read(),original);
 assert.equal((await noFunds.debt()).paid,0);
 const f=await creditFixture(t);await f.approve();await f.buy();await f.age(1);
 const before=await f.read(),old=await f.debt();
 const x=f.e.db;
 assert.throws(()=>x.exec("UPDATE "+dealerNotes+" SET paid=total,closed_ms=0"),/invalid_change/);
 assert.throws(()=>x.exec("INSERT OR REPLACE INTO "+dealerNotes+" SELECT * FROM "+dealerNotes),/duplicate/);
 assert.throws(()=>x.exec("UPDATE society_npc_economic_principals SET actor_json=json_remove(actor_json,'$.caravan')"),/outstanding|npc_actor_ledger/);
 x.exec("CREATE TRIGGER late_debit AFTER UPDATE ON "+dealerNotes+" BEGIN SELECT RAISE(ABORT,'late debit'); END");
 await assert.rejects(f.pay(1),/late debit/);
 assert.deepEqual(await f.read(),before);assert.deepEqual(await f.debt(),old);
 x.exec("DROP TRIGGER late_debit");
 await f.pay(1);const paid=await f.read();
 assert.throws(()=>x.exec("DELETE FROM society_receipts WHERE command='npc-vehicle-pay'"),/dealer_history/);
 await assert.rejects(f.pay(2));assert.deepEqual(await f.read(),paid);
});
if(national&&process.env.MINIFLARE_MODULE)test('Workerd D1 typed dealer funding, atomic debit and full concurrent schedule',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',d1Persist:false,d1Databases:{DB:'credit'}});
 t.after(()=>mf.dispose());
 const f=await creditFixture(t,{install:false}),db=await mf.getD1Database('DB');
 await initializeFamilyD1(db,f.e);await f.migrate(db);
 await lifecycle(f.on(db));
});
