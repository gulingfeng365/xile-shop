import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {quoteCar} from '../../site/city2d-fleet.js';
import {settleNpcCarPurchase as settle} from './world63-npc-car-purchase.mjs';
import {applyNpcGarageProof as garage} from './world63-npc-private-garage.mjs';

const schema=['world63-npc-private-garage.candidate.sql','world63-npc-car-purchase.candidate.sql']
 .map(name=>readFileSync(new URL(name,import.meta.url),'utf8')).join('\n');
const quote=quoteCar(1);
const ctx=(orderId='order-a',npcId='civic-19-sandbox',worldNow=100)=>({epoch:'fictional',orderId,npcId,worldNow});
function fixture(t,{cash=720,path=':memory:',init=true}={}){
 const db=new DatabaseSync(path);
 db.exec('PRAGMA foreign_keys=ON');
 t.after(()=>db.close());
 const api={prepare(sql){const statement=db.prepare(sql);return {bind(...values){return {
  run:()=>statement.run(...values),first:()=>statement.get(...values)
 }}}}};
 if(init){
  db.exec(schema);
  db.exec(`
 INSERT INTO npc_garage_world VALUES('fictional','map-1');
 INSERT INTO npc_garage_identity_proof VALUES('fictional','civic-19-sandbox','isolated-role:19',1),('fictional','other-npc','isolated-role:20',1);
 INSERT INTO npc_garage_bay_proof VALUES
 ('fictional','bay-a','civic-19-sandbox','map-1','private-survey:a','marked-region-a',0,1,1),
 ('fictional','bay-b','other-npc','map-1','private-survey:b','marked-region-b',0,1,1);
 INSERT INTO npc_car_sale_dealer VALUES('fictional','dealer-a',0,1);
 INSERT INTO npc_car_sale_stock VALUES
 ('fictional','car-a','dealer-a','issuance:a',1,80,1),
 ('fictional','car-b','dealer-a','issuance:b',1,80,1);
 INSERT INTO npc_car_sale_cash VALUES
 ('fictional','civic-19-sandbox',${cash},200,0),
 ('fictional','other-npc',90000,200,0);
 `);
  db.prepare("INSERT INTO npc_car_sale_quote VALUES('fictional','dealer-a',1,7,?,?,?,?,1)")
   .run(quote.retail,quote.tax,quote.insurance,quote.registration);
 }
 return {db,api};
}
function approval(db,id='order-a',{npc='civic-19-sandbox',car='car-a',bay='bay-a',rev=0,total=quote.total,from=95,until=115}={}){
 db.prepare(`INSERT INTO npc_car_sale_order_proof VALUES
 ('fictional',?,?,?,?,'dealer-a',1,7,?,?,?,'map-1',?,?)`).run(id,npc,car,bay,total,rev,'staged:'+id,from,until);
}
function effects(db){
 const rows=(table,select='*')=>db.prepare('SELECT '+select+' FROM '+table+' ORDER BY 1,2').all().map(r=>({...r}));
 return {
  cash:rows('npc_car_sale_cash','npc_id,balance,revision'),stock:rows('npc_car_sale_stock','vehicle_id,available'),
  dealerships:rows('npc_car_dealer_cash'),treasury:rows('npc_car_treasury_cash'),
  titles:rows('npc_garage_title_proof'),bays:rows('npc_garage_assignment'),receipts:rows('npc_car_sale_receipt')
 };
}

test('formal-model 720 seed funds and life reserve: no debit, income, inventory, title, bay or receipt changes',async t=>{
 const {db,api}=fixture(t);
 approval(db); const before=effects(db);
 assert.equal(quote.total,67422);
 await assert.rejects(settle(api,ctx()),/insufficient funds/);
 assert.deepEqual(effects(db),before);
});
test('fully funded isolated NPC buys once; conserved ledger, dealer cash, treasury, title, real bay and garage out/return',async t=>{
 const {db,api}=fixture(t,{cash:90000});
 approval(db);
 const expected={total:quote.total,quoteRevision:7,occurredAt:101};
 assert.deepEqual({...await settle(api,ctx('order-a','civic-19-sandbox',101))},expected);
 const bought=effects(db);
 assert.equal(bought.cash[0].balance,90000-quote.total);
 assert.equal(bought.cash[0].revision,1);
 assert.equal(bought.dealerships[0].balance,quote.retail);
 assert.equal(bought.treasury[0].balance,quote.tax+quote.insurance+quote.registration);
 assert.equal(bought.cash[0].balance+bought.dealerships[0].balance+bought.treasury[0].balance,90000);
 assert.equal(bought.stock[0].available,0);
 assert.equal(bought.titles[0].title_ref,'issuance:a');
 assert.equal(bought.titles[0].npc_id,'civic-19-sandbox');
 assert.equal(bought.bays[0].bay_id,'bay-a');
 assert.equal(bought.receipts.length,1);
 assert.deepEqual({...await settle(api,ctx('order-a','civic-19-sandbox',999))},expected);
 assert.equal(await settle(api,ctx('order-a','other-npc')),null);
 assert.deepEqual(effects(db),bought);
 for(const [rev,action] of [[1,'depart'],[2,'return']]){
  db.prepare(`INSERT INTO npc_garage_motion_proof VALUES
  ('fictional',?,'civic-19-sandbox','car-a','bay-a','map-1',?,'test-commute',?,102,200)`).run(action,action,rev);
  assert.equal((await garage(api,{epoch:'fictional',npcId:'civic-19-sandbox',proofId:action,worldNow:104+rev})).revision,rev+1);
 }
 assert.equal(effects(db).bays[0].status,'parked');
});
test('only approved staged stock, immutable current quote, and current trusted budget revision can settle',async t=>{
 const {db,api}=fixture(t,{cash:90000});
 approval(db,'order-bad-total',{total:quote.total-1});approval(db,'order-bad-rev',{rev:1});
 approval(db,'order-a');
 await assert.rejects(settle(api,{...ctx(),bayId:'bay-b',x:22}),/Invalid internal/);
 await assert.rejects(settle(api,ctx('order-bad-total')),/CHECK|authority/);
 await assert.rejects(settle(api,ctx('order-bad-rev')),/cash revision/);
 await assert.rejects(settle(api,ctx('order-a','civic-19-sandbox',94)),/stale authority/);
 assert.throws(()=>db.exec('UPDATE npc_car_sale_quote SET retail=1 WHERE quote_rev=7'),/publish a new revision/);
 db.exec('UPDATE npc_car_sale_quote SET current=0 WHERE quote_rev=7');
 db.prepare("INSERT INTO npc_car_sale_quote VALUES('fictional','dealer-a',1,8,?,?,?,?,1)")
  .run(quote.retail,quote.tax,quote.insurance,quote.registration);
 const before=effects(db);
 await assert.rejects(settle(api,ctx()),/stale authority/);
 assert.deepEqual(effects(db),before);
});
test('concurrent SQLite owners cannot get shared stock; replay after rollback succeeds once; another car cannot take the occupied bay',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'npc-car-sale-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const path=join(dir,'candidate.sqlite');
 const {db,api}=fixture(t,{cash:180000,path});
 const other=fixture(t,{path,init:false});
 approval(db);approval(db,'order-other',{npc:'other-npc',bay:'bay-b'});
 approval(db,'order-new-car',{car:'car-b',rev:1});
 const before=effects(db);
 db.exec('BEGIN IMMEDIATE');
 await settle(api,ctx());
 assert.deepEqual(effects(other.db),before);
 await assert.rejects(settle(other.api,ctx('order-other','other-npc')),/locked/);
 db.exec('ROLLBACK');
 assert.deepEqual(effects(db),before);
 await settle(other.api,ctx());
 const winner=effects(db);
 await assert.rejects(settle(api,ctx('order-other','other-npc')),/stale authority|UNIQUE/);
 await assert.rejects(settle(api,ctx('order-new-car')),/UNIQUE/);
 assert.deepEqual(effects(db),winner); // collision occurs after attempted debit and credits
 assert.equal(winner.stock[1].available,1);
 assert.equal(winner.cash[1].balance,90000);
});

test('family guard: siblings cannot reuse one household revision or one travel need; two funded distinct needs may settle',async t=>{
 const {db,api}=fixture(t,{cash:180000});
 db.exec(readFileSync(new URL('./world63-household-car-guard.candidate.sql',import.meta.url),'utf8'));
 db.exec(`
 INSERT INTO npc_household_car_budget VALUES('fictional','family-test',3,'settled-month-1',170000,2600);
 INSERT INTO npc_household_car_member VALUES
 ('fictional','family-test','civic-19-sandbox',1),('fictional','family-test','other-npc',1);
 `);
 approval(db);approval(db,'order-other',{npc:'other-npc',bay:'bay-b',car:'car-b'});
 const stage=db.prepare(`INSERT INTO npc_household_car_plan VALUES
 ('fictional',?,'family-test',?,?,'settled-month-1',?,67422,650)`);
 const budget=()=>({...db.prepare('SELECT revision,upfront_room,monthly_room FROM npc_household_car_budget').get()});
 await assert.rejects(settle(api,ctx()),/missing approved spending plan/);
 assert.equal(effects(db).receipts.length,0);
 stage.run('order-a','civic-19-sandbox',3,'commute-shared');
 stage.run('order-other','other-npc',3,'commute-shared');
 await settle(api,ctx());
 const bought=effects(db),limit=budget();
 assert.deepEqual(limit,{revision:4,upfront_room:102578,monthly_room:1950});
 await assert.rejects(settle(api,ctx('order-other','other-npc')),/budget changed/);
 // Same need even with fresh planning copy cannot buy a second car.
 assert.throws(()=>db.exec("UPDATE npc_household_car_plan SET budget_rev=4 WHERE order_id='order-other'"),/fresh plan/);
 approval(db,'order-same-need',{npc:'other-npc',bay:'bay-b',car:'car-b'});
 stage.run('order-same-need','other-npc',4,'commute-shared');
 await assert.rejects(settle(api,ctx('order-same-need','other-npc')),/UNIQUE/);
 assert.deepEqual(effects(db),bought);assert.deepEqual(budget(),limit);
 // New authorized use, enough cash, separate car and bay: ownership of >1 is possible.
 approval(db,'order-distinct',{npc:'other-npc',bay:'bay-b',car:'car-b'});
 stage.run('order-distinct','other-npc',4,'evening-shift');
 await settle(api,ctx('order-distinct','other-npc'));
 assert.deepEqual(budget(),{revision:5,upfront_room:35156,monthly_room:1300});
 assert.equal(effects(db).titles.length,2);
 assert.equal(effects(db).receipts.length,2);
});
