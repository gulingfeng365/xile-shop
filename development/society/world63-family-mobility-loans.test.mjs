import assert from 'node:assert/strict';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import {national} from '../../site/city2d-grid.js';
import {loansFixture} from './world63-family-mobility-loans-fixture.mjs';
import {cancelFamilyPurchase,familyMarketOffice} from './world63-family-mobility-market.mjs';
import {recordFamilyRight,familyLicenceOffice} from './world63-family-mobility-rights.mjs';

const fixture=async(t,options)=>{const s=await loansFixture(options);t.after(s.close);return s};
const get=async s=>{
 const response=await s.call();assert.equal(response.status,200);
 const body=await response.text();
 for(const key of [s.uid,s.token,'vehicleInstanceId','deposit','wallet','approval','topologyHash','generation','householdId'])
  assert.ok(!body.includes(key));
 return JSON.parse(body);
};
async function race(s,ref){
 const attempts=await Promise.all([s.call(ref),s.call(ref)]);
 const results=await Promise.all(attempts.map(r=>r.json()));
 assert.ok(results.every(r=>r.ok),JSON.stringify(results));
 assert.equal(results.filter(r=>!r.replayed).length,1);
 assert.deepEqual(await(await s.call(ref)).json(),{ok:true,replayed:true});
}
async function lifecycle(s){
 const db=s.env.XILE_DB;
 const initial=await s.read(),{offer}=await get(s);
 assert.equal(offer.total,s.total);
 assert.deepEqual(offer.loan,{kind:'bank',principal:600,down:offer.total-600,peak:255,termWeeks:12,
  totalDue:609,installment:51,lastInstallment:48,periods:12,aprBps:1200});
 assert.equal((await s.call(offer.actionRef,{amount:1})).status,400);
 assert.equal((await s.call(offer.actionRef)).status,409);
 assert.deepEqual(await s.read(),initial);
 await s.atDealer();
 await race(s,offer.actionRef);
 const bought=await s.read();
 assert.ok(bought.car);
 assert.deepEqual({...bought},{...initial,car:bought.car,deposit:5000,loans:1,events:1,liens:1,stock:1,active:1,paid:0});
 const remove=()=>db.prepare("UPDATE society_entities SET body=json_remove(body,'$.caravan') WHERE kind='people' AND entity_id=?").bind(s.uid).run();
 await assert.rejects(async()=>remove(),/family_bank_vehicle_outstanding/);
 await assert.rejects(async()=>db.prepare(`INSERT OR REPLACE INTO society_entities
  SELECT kind,entity_id,revision,json_remove(body,'$.caravan') FROM society_entities
  WHERE kind='people' AND entity_id=?`).bind(s.uid).run(),/family_bank_vehicle_outstanding/);
 const {bill}=await get(s);
 assert.equal(bill.paid,0);assert.equal(bill.dueNow,0);
 const advance=bill.options.find(o=>o.kind==='advance');
 assert.equal(advance.amount,51);
 await db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').bind(s.uid).run();
 assert.equal((await s.call(advance.actionRef)).status,409);
 assert.deepEqual(await s.read(),bought);
 await db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').bind(s.uid).run();
 await race(s,advance.actionRef);
 assert.deepEqual({...await s.read()},{...bought,deposit:4949,paid:51,payments:1,posted:1,events:2});
 assert.equal((await s.call(bill.options.find(o=>o.kind==='payoff').actionRef)).status,409);
 // Age this isolated loan only. Use the original bank's real-week schedule.
 await db.prepare('UPDATE bank_loans SET start_at=? WHERE user_id=?')
  .bind(new Date(Date.now()-15*86400000).toISOString(),s.uid).run();
 const {bill:late}=await get(s);
 assert.equal(late.dueNow,51);
 await race(s,late.options.find(o=>o.kind==='due').actionRef);
 const {bill:remaining}=await get(s);
 assert.equal(remaining.dueNow,0);assert.equal(remaining.paid,102);
 await race(s,remaining.options.find(o=>o.kind==='payoff').actionRef);
 const paid=102+remaining.outstanding;
 assert.deepEqual({...await s.read()},{...bought,deposit:5000-paid,paid,payments:3,posted:3,events:4,active:0});
 assert.deepEqual(await get(s),{offer:null,bill:null});
 await remove();
 assert.equal((await s.read()).car,null);
 assert.deepEqual((await db.prepare('PRAGMA foreign_key_check').all()).results,[]);
}

if(national)test('original loan, deposit, sale, title lock, advance, past due and final release are idempotent',async t=>{
 await lifecycle(await fixture(t));
});
if(national)test('late failure rolls back bank funding, title, dealer, receipt and approval together',async t=>{
 const s=await fixture(t),{offer}=await get(s),before=await s.read();
 const snapshot=()=>s.db.prepare('SELECT * FROM society_world').get();
 const world=snapshot();
 s.db.exec("CREATE TRIGGER stop_link BEFORE INSERT ON world63_family_bank_cars_v1 BEGIN SELECT RAISE(ABORT,'late'); END");
 await s.atDealer();assert.equal((await s.call(offer.actionRef)).status,409);
 assert.deepEqual(await s.read(),before);assert.deepEqual(snapshot(),world);assert.equal(s.count(),0);
 s.db.exec("DROP TRIGGER stop_link");await s.atDealer();await race(s,offer.actionRef);
 const {bill}=await get(s),bought=await s.read();
 s.db.exec("CREATE TRIGGER stop_payment BEFORE INSERT ON world63_family_bank_payments_v1 BEGIN SELECT RAISE(ABORT,'late'); END");
 assert.equal((await s.call(bill.options[0].actionRef)).status,409);
 assert.deepEqual(await s.read(),bought);
});
if(national)test('repayment and approval limits cannot be overridden or silently converted into cash sales',async t=>{
 for(const spec of [{principal:1001},{weeks:6},{maximumInterest:8},{wage:1000}]){
  const s=await fixture(t,spec),before=await s.read();
  assert.equal((await s.call()).status,409);assert.deepEqual(await s.read(),before);
 }
 const s=await fixture(t),{offer}=await get(s),before=await s.read();
 await recordFamilyRight(s.env.XILE_DB,s.q,{...s.m,op:'revoke',verified:true,prior:'driver',evidence:'revoked'},familyLicenceOffice);
 await s.atDealer();assert.equal((await s.call(offer.actionRef)).status,409);
 assert.deepEqual(await s.read(),before);
 await cancelFamilyPurchase(s.env.XILE_DB,{approval:s.proof.approval,evidence:'withdrawn'},familyMarketOffice);
 assert.deepEqual(await get(s),{bill:null,offer:null});
});
if(national)test('cash mandate posts one full purchase without a loan or lien',async t=>{
 const s=await fixture(t,{finance:false}),{offer}=await get(s);
 assert.equal(offer.loan,null);
 await s.atDealer();await race(s,offer.actionRef);
 const a=await s.read();
 assert.deepEqual([a.loans,a.liens,a.wallet,a.deposit,a.stock,a.events],[0,0,0,5000,1,0]);
});
if(national&&process.env.MINIFLARE_MODULE)test('Workerd D1 with original bank triggers and concurrent household confirmations',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',d1Persist:false,d1Databases:{DB:'loans'}});
 t.after(()=>mf.dispose());
 const s=await fixture(t);
 await s.workerd(await mf.getD1Database('DB'),initializeFamilyD1);
 await lifecycle(s);
});
if(national)test('a stale starting position cannot be renewed by confirming a purchase',async t=>{
 const s=await fixture(t),{offer}=await get(s),before=await s.read();
 await s.atDealer();
 const head=()=>s.db.prepare("SELECT seq,real_ms FROM world63_formal_motion_heads WHERE subject_key=?").get(s.uid);
 const start=head();
 t.mock.method(Date,'now',()=>start.real_ms+5000);
 assert.equal((await s.call(offer.actionRef)).status,409);
 assert.deepEqual(head(),start);assert.deepEqual(await s.read(),before);
});

test('private bank quote never forwards a signed request to a redirected destination',async()=>{
 const {originalBankReader}=await import('./world63-family-mobility-loans.mjs');
 const url='https://isolated.invalid/api/world/world63/society/family-vehicles/finance';
 const request=new Request(url,{method:'POST',headers:{cookie:'test-session=fixture',authorization:'do-not-copy'}});
 const called=[];
 let response;
 const read=originalBankReader({fetch(internal){
  assert.equal(internal.method,'GET');
  assert.equal(internal.headers.has('authorization'),false);
  assert.equal(internal.headers.get('cookie'),'test-session=fixture');
  assert.equal(internal.redirect,'manual');
  called.push(internal.url);return response;
 }},request,{});
 for(const status of [301,302,303,307,308,200]){
  response=Response.json({ok:true},{status,headers:{location:'https://other.invalid/loan'}});
  await assert.rejects(read({principal:600,weeks:12}),/原银行/);
 }
 response=Response.json({quote:'verified'});
 assert.deepEqual(await read(),{quote:'verified'});
 assert.deepEqual(called,[...Array(6).fill('https://isolated.invalid/api/loan?principal=600&weeks=12'),
  'https://isolated.invalid/api/loan']);
});
