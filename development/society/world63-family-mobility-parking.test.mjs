import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {national} from '../../site/city2d-grid.js';
import {loansFixture} from './world63-family-mobility-loans-fixture.mjs';
import {createFamilyFinance,familyFinanceAuthority,familyFinancePath} from './world63-family-mobility-loans.mjs';
import {origin} from './world63-family-mobility-gateway-fixture.mjs';
import {runtimeFixture} from './world63-family-mobility-runtime-fixture.mjs';
import {playerParkingQuotes} from './world63-family-mobility-parking.mjs';
import {familyParkingOffice,readFamilyParking,readUsableFamilyParking} from './world63-family-mobility-rights.mjs';
import {testTariff,quotePlayerSpace} from './world63-family-mobility-parking-fixture.mjs';
import {bindFamilySource} from './world63-family-mobility-service.mjs';
import {oneWorld,regional,initializeAssembly} from './world63-family-mobility-nationwide-fixture.mjs';
import {serviceFixture} from './world63-family-mobility-service-fixture.mjs';
import {familySchemaReview,prepareFamilyAssembly} from './world63-family-mobility-assembly.mjs';

const read=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const issued=(db,q,s)=>readUsableFamilyParking(db,q,s.proof.bayKey,1);
const treasury=async db=>({...await read(db,`SELECT version,json_extract(body,'$.treasury') funds,
 (SELECT count(*) FROM world63_family_parking_fees_v1) bills,
 (SELECT count(*) FROM society_receipts WHERE command IN ('family-vehicle-parking','npc-vehicle-parking')) fees
 FROM society_world`)});
const accounts=async s=>({...await treasury(s.env.XILE_DB),...await s.read()});
const get=async s=>{
 const r=await s.call();assert.equal(r.status,200);
 const text=await r.text();
 for(const v of [s.uid,s.token,'deposit','householdId','test-invoice-A','paid-permit',s.proof.bayKey,'pose','tariff'])
  assert.equal(text.includes(v),false);
 return JSON.parse(text);
};
async function player(t,db,initialize){
 const s=await loansFixture({extraReceipts:[{type:'reserve-before-test',amount:40}]});t.after(s.close);
 if(db)await s.workerd(db,initialize);
 return s;
}

async function playerSale(s){
 const db=s.env.XILE_DB,before=await accounts(s);
 const original=(await get(s)).offer;
 const {q}=await quotePlayerSpace(s);
 assert.equal((await readFamilyParking(db,q,s.proof.bayKey,1)).monthlyCost,30);
 assert.equal(await issued(db,q,s),null);
 const quote=await get(s);
 assert.equal(quote.offer,null);
 const {actionRef,...view}=quote.parking[0];
 assert.deepEqual(view,{town:'喜乐城',publicCode:'P-07',amount:40,payWithin:86220000,remaining:86400000});
 assert.equal((await s.call(original.actionRef)).status,409);
 assert.equal((await s.call(actionRef,{amount:0})).status,400);
 assert.deepEqual(await accounts(s),before);
 // Independent handlers cannot reuse the same in-process pending map.
 const other=createFamilyFinance({bank:s.bank,manifestId:q.manifestId,readPeers:async()=>[]},familyFinanceAuthority);
 const request=new Request(origin+familyFinancePath,{method:'POST',body:JSON.stringify({actionRef}),
  headers:{cookie:s.cookie,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',origin}});
 const posts=await Promise.all([s.call(actionRef),other(request,s.env)]);
 const results=await Promise.all(posts.map(r=>r.json()));
 assert.ok(results.every(r=>r.ok));
 assert.equal(results.filter(r=>r.replayed).length,1);
 assert.deepEqual(await (await s.call(actionRef)).json(),{ok:true,replayed:true});
 const paid={...before,deposit:before.deposit-40,version:before.version+1,funds:before.funds+40,fees:1,bills:1};
 assert.deepEqual(await accounts(s),paid);
 assert.equal((await issued(db,{...q,worldVersion:paid.version},s)).ref,'paid-permit');
 const next=await get(s);
 assert.equal(next.parking,undefined);
 assert.equal(next.offer.monthlyCost,original.monthlyCost+30);
 assert.equal(next.offer.total,original.total);
 assert.notEqual(original.actionRef,next.offer.actionRef);
 await s.atDealer();
 assert.equal((await s.call(next.offer.actionRef)).status,200);
 const bought=await s.read();assert.ok(bought.car&&bought.active);
 assert.equal(bought.deposit,5000);
 assert.deepEqual(await (await s.call(actionRef)).json(),{ok:true,replayed:true});
 const bill=(await get(s)).bill;
 assert.equal((await s.call(bill.options.find(x=>x.kind==='advance').actionRef)).status,200);
 assert.equal((await s.read()).paid,51);
 await assert.rejects(async()=>db.prepare('DELETE FROM world63_family_parking_fees_v1').run());
 await assert.rejects(async()=>db.prepare('INSERT OR REPLACE INTO world63_family_parking_fees_v1 SELECT * FROM world63_family_parking_fees_v1').run());
 const receipt=" FROM society_receipts WHERE command='family-vehicle-parking'";
 for(const sql of ["UPDATE society_receipts SET delta=0 WHERE command='family-vehicle-parking'",
    'INSERT OR REPLACE INTO society_receipts SELECT actor,request_id,command,0,version+1,world_ms'+receipt,
    'DELETE'+receipt]){
  await assert.rejects(async()=>db.prepare(sql).run());
 }
 assert.equal((await treasury(db)).fees,1);
 assert.deepEqual((await db.prepare('PRAGMA foreign_key_check').all()).results,[]);
}
if(national)test('one independent signed parking payment before original loan, physical sale, and repayment',async t=>{
 await playerSale(await player(t));
});
if(national)test('bad bills, frozen payer, insufficient funds, revocation and late treasury failure cannot lose money',async t=>{
 const s=await player(t),db=s.env.XILE_DB;
 const tariff=testTariff(s.proof.until);
 for(const invalid of [{payee:'other'},{amount:-1},{amount:0},{payBy:s.proof.until+1},{publicCode:'<input>'}]){
  await assert.rejects(quotePlayerSpace(s,{tariff:{...tariff,...invalid}}));
 }
 await assert.rejects(quotePlayerSpace(s,{monthlyCost:0}));
 const {q}=await quotePlayerSpace(s);
 const {actionRef}= (await get(s)).parking[0];
 const before=await accounts(s);
 for(const field of ['frozen=1','deposit=39']){
  s.db.prepare('UPDATE bank_accounts SET '+field+' WHERE user_id=?').run(s.uid);
  const state=await accounts(s);
  assert.equal((await s.call(actionRef)).status,409);
  assert.deepEqual(await accounts(s),state);
  s.db.prepare('UPDATE bank_accounts SET frozen=0,deposit=? WHERE user_id=?').run(before.deposit,s.uid);
 }
 s.db.exec("CREATE TRIGGER test_abort_after_charge BEFORE UPDATE OF body ON society_world BEGIN SELECT RAISE(ABORT,'late_failure'); END");
 assert.equal((await s.call(actionRef)).status,409);
 assert.deepEqual(await accounts(s),before);
 s.db.exec('DROP TRIGGER test_abort_after_charge');
 await quotePlayerSpace(s,{prior:'paid-permit',op:'revoke',evidence:'cancelled'});
 assert.equal((await s.call(actionRef)).status,409);
 assert.deepEqual(await accounts(s),before);
 assert.equal(await issued(db,q,s),null);
});
if(national)test('unpriced collection authority cannot collect and paid receipt survives revocation',async t=>{
 const s=await player(t),db=s.env.XILE_DB;
 const {q}=await quotePlayerSpace(s,{tariff:undefined,evidence:'no-bill'});
 assert.equal(await issued(db,q,s),null);assert.equal((await s.call()).status,409);
 await quotePlayerSpace(s,{prior:'no-bill'});
 const {actionRef}=(await get(s)).parking[0];
 assert.equal((await s.call(actionRef)).status,200);
 const paid=await accounts(s);
 await quotePlayerSpace(s,{prior:'paid-permit',op:'revoke',evidence:'revoked'});
 assert.equal(await issued(db,{...q,worldVersion:paid.version},s),null);
 assert.equal((await (await s.call(actionRef)).json()).replayed,true);
 await quotePlayerSpace(s,{prior:'revoked',evidence:'repeat-invoice'});
 assert.equal((await s.call()).status,409);
 assert.deepEqual(await accounts(s),paid);
});

async function npcSale(t,db,initialize){
 const f=await oneWorld(t,[0]);
 if(db)await initialize(db,f.e);
 db??=f.store;
 const review=await prepareFamilyAssembly(db,familySchemaReview);
 const count=await initializeAssembly(db,db===f.store?f.e.db:null);
 t.diagnostic(JSON.stringify({objects:review.expected.objects,statements:count}));
 const s=f.on(db);
 await s.payroll();
 const {apply,prepare,files,advance}=serviceFixture(f,s);
 const [row]=f.rows,docs=files.get(row.ordinal);
 const tariff=testTariff(docs.parking.until);
 Object.assign(docs.parking,{monthlyCost:30,tariff});
 assert.equal(bindFamilySource('parkingPayment',()=>true,familyParkingOffice),null);
 await prepare(row);
 const funds=async()=>({...await treasury(db),...await read(db,`SELECT b.deposit,p.actor_revision revision,
  json_extract(p.actor_json,'$.caravan.vehicleInstanceId') car,
  (SELECT count(*) FROM users) users FROM bank_accounts b
  JOIN society_npc_economic_principals p ON p.principal_key=b.npc_principal_key
  WHERE p.principal_key=? AND b.user_id IS NULL`,row.principal)});
 const before=await funds();
 assert.equal(before.deposit,80000);
 assert.equal((await apply(row,'opportunity')).status,'held');
 const approval={receipt:'one-debit',evidence:docs.parking.evidence,verified:true,budgetApproved:true,
  consent:true,amount:tariff.amount,bill:tariff.bill,payee:'treasury',protectedReserve:5000};
 const pay=()=>apply(row,'parkingPayment');
 for(const invalid of [{amount:41},{protectedReserve:79961},{consent:false},{budgetApproved:false},{bill:'another'},
   {payee:'other'},{evidence:'licence-0'},{sourceKind:'player'}]){
  docs.parkingPayment={...approval,...invalid};
  await assert.rejects(pay());
 }
 const pin=await s.pin();
 await assert.rejects(async()=>db.prepare("INSERT INTO society_receipts VALUES(?,?,'npc-vehicle-parking',-40,?,?)")
  .bind(row.principal,'unapproved',pin.worldVersion+1,pin.worldMs).run(),/npc_parking_authority|family_parking_receipt/);
 assert.deepEqual(await funds(),before);
 docs.parkingPayment=approval;
 assert.equal((await pay()).status,'recorded');
 assert.equal((await pay()).status,'replayed');
 docs.parkingPayment={...approval,receipt:'duplicate'};
 await assert.rejects(pay());
 assert.deepEqual(await funds(),{...before,deposit:79960,version:before.version+1,funds:before.funds+40,fees:1,bills:1});
 assert.equal((await apply(row,'opportunity')).status,'queued');
 assert.equal((await funds()).car,null);
 assert.equal((await advance({kind:'buyer',city:0})).counts.purchased,1);
 const after=await funds();
 assert.ok(after.car);
 assert.deepEqual([after.deposit,after.fees,after.users],[34960,1,0]);
 const q={...await s.pin(),map:f.world,city:0,householdId:row.householdId};
 const key=docs.opportunity.offers[0].bayKey;
 assert.equal((await readUsableFamilyParking(db,q,key,1)).ref,docs.parking.evidence);
 await s.age(1);
 assert.equal(await readUsableFamilyParking(db,{...q,...await s.pin()},key,1),null);
 assert.equal((await advance({kind:'payment'})).counts.paid,1);
 const later=await funds();
 assert.equal(later.car,after.car);
 assert.equal(later.fees,1);
 assert.deepEqual((await db.prepare('PRAGMA foreign_key_check').all()).results,[]);
}
if(national&&regional)test('typed municipal parking expense, dealer loan, expiry without renewal and due payment',async t=>{
 await npcSale(t);
});
if(national&&regional&&process.env.MINIFLARE_MODULE)test('Workerd D1 independent municipal payment and sale for both types of payer',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',
  d1Persist:false,d1Databases:{PLAYER:'player-parking',NPC:'npc-parking'}});
 t.after(()=>mf.dispose());
 await playerSale(await player(t,await mf.getD1Database('PLAYER'),initializeFamilyD1));
 await npcSale(t,await mf.getD1Database('NPC'),initializeFamilyD1);
});

if(national)test('household sharing needs the settled right and cannot bill its driver or use a revoked destination',async t=>{
 const s=await runtimeFixture();t.after(s.close);
 const {offer}=await s.view('/finance');
 await s.atDealer();
 assert.equal((await s.call('/finance',0,{actionRef:offer.actionRef})).status,200);
 await s.license();
 await quotePlayerSpace(s);
 await assert.rejects(s.approve(await s.plan()));
 const initial=await s.read(),first=await s.view('/finance');
 assert.ok(first.bill&&first.parking.length===1);
 const {actionRef}=first.parking[0];
 assert.equal((await s.view('/finance',1)).parking,undefined);
 assert.equal((await s.call('/finance',1,{actionRef})).status,409);
 assert.deepEqual(await s.read(),initial);
 assert.equal((await s.call('/finance',0,{actionRef})).status,200);
 const after=await s.read();
 assert.deepEqual({...after},{...initial,deposit:initial.deposit-40});
 s.restart();
 assert.equal((await s.view('/finance')).parking,undefined);
 assert.equal((await s.approve(await s.plan())).replayed,false);
 await s.send(0,'grant');
 const pickup=(await s.view('/use',1)).actions.preparePickup;
 await quotePlayerSpace(s,{prior:'paid-permit',op:'revoke',evidence:'no-longer-authorized'});
 await s.stand();
 assert.equal((await s.call('/use',1,{actionRef:pickup})).status,409);
 assert.deepEqual(await s.read(),after);
 assert.equal((await s.view()).summary.parked,1);
});

if(national)test('last-moment revocation invalidates an already read charge without a world tick',async t=>{
 const s=await player(t),db=s.env.XILE_DB;
 const {q}=await quotePlayerSpace(s);
 const member=await read(db,"SELECT ordinal,cid,generation,state_hash stateHash FROM society_pop_members WHERE source_key=?",s.uid);
 const [invoice]=await playerParkingQuotes(db,{...q,...member,uid:s.uid});
 const before=await accounts(s);
 await assert.rejects(invoice.pay('bad-ref'));
 await quotePlayerSpace(s,{prior:'paid-permit',op:'revoke',evidence:'just-revoked'});
 await assert.rejects(invoice.pay(invoice.view.actionRef),/family_parking_changed/);
 assert.deepEqual(await accounts(s),before);
});

if(national)test('an unpaid invoice becomes uncollectible at its exact deadline even while the marking permit remains',async t=>{
 const s=await player(t),db=s.env.XILE_DB,payBy=s.q.worldMs+20000;
 const {q}=await quotePlayerSpace(s,{tariff:{...testTariff(s.proof.until),payBy}});
 const {actionRef}=(await get(s)).parking[0];
 const v=q.worldVersion+1;
 s.db.prepare("INSERT INTO society_receipts VALUES('','settle-cutoff','tick',0,?,?)").run(v,payBy);
 s.db.prepare("UPDATE society_world SET version=?,body=json_set(body,'$.now',?)").run(v,payBy);
 Object.assign(s.clock,{worldMs:payBy+125,motionMs:payBy,revision:s.clock.revision+1});
 const at={...q,worldMs:payBy,worldVersion:v},before=await accounts(s);
 assert.ok(await readFamilyParking(db,at,s.proof.bayKey,1));
 assert.equal(await issued(db,at,s),null);
 assert.equal((await s.call(actionRef)).status,409);
 assert.deepEqual(await accounts(s),before);
});
