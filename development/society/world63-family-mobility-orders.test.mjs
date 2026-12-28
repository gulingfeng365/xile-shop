import assert from 'node:assert/strict';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import {national} from '../../site/city2d-grid.js';
import {loansFixture} from './world63-family-mobility-loans-fixture.mjs';
import {runtimeFixture} from './world63-family-mobility-runtime-fixture.mjs';
import {recordFamilyRight,familyLicenceOffice} from './world63-family-mobility-rights.mjs';
import {familyQueue} from './world63-family-mobility-dispatch-schema.mjs';
import {oneWorld,regional,initializeAssembly} from './world63-family-mobility-nationwide-fixture.mjs';
import {serviceFixture} from './world63-family-mobility-service-fixture.mjs';

async function fixture(t,finance=true){
 const s=await loansFixture({pending:false,finance});
 t.after(s.close);
 return s;
}
const cancel=(s,receipt)=>({receipt,verified:true,consent:true,withdrawalApproved:true,approval:s.proof.approval,
 personalConfirmation:true,uid:s.uid});

if(national)test('an application requires the matching signed personal order and explicit terms, never a projection or NPC authorization',async t=>{
 const s=await fixture(t),original=s.files.playerOrder,initial=await s.read();
 assert.deepEqual(await (await s.call()).json(),{bill:null,offer:null});
 assert.equal((await s.publish('playerOrder',1,'no-such-application')).status,'missing');
 const loan=original.finance;
 for(const changes of [{uid:s.ids[1]},{personalConfirmation:false},{consent:false},{modelOnly:true},{automaticPurchaseApproved:true},
  {householdId:'someone-else'},{memberRevision:999},{cid:'another'},{approval:'swapped'},{payment:'cash'},
  {payment:undefined},{finance:undefined},{finance:{...loan,kind:'dealer'}},{finance:{...loan,principal:19}},
  {finance:{...loan,principal:1001}},{finance:{...loan,consent:false}},{finance:{...loan,holdTitle:false}},
  {finance:{...loan,weeks:5}},{finance:{...loan,maximumInterest:-1}}]){
  s.files.playerOrder={...original,...changes};
  await assert.rejects(s.publish());
 }
 assert.equal(s.db.prepare('SELECT count(*) n FROM world63_family_market_v1').get().n,0);
 s.files.playerOrder=original;
 const race=await Promise.all([s.publish(),s.publish()]);
 assert.deepEqual(race.map(x=>x.status).sort(),['recorded','replayed']);
 assert.deepEqual(await s.read(),initial);
 s.files.playerOrder={...original,maxPrice:original.maxPrice+1};
 await assert.rejects(s.publish());
 const {offer,withdrawal}=await (await s.call()).json();
 assert.ok(offer.loan&&withdrawal.actionRef!==offer.actionRef);
 assert.deepEqual(await s.read(),initial);
});

async function personal(t,d1,initialize){
 const s=await runtimeFixture({d1,initialize});t.after(s.close);
 const initial=await s.read(),db=s.env.XILE_DB;
 const {offer,withdrawal}=await s.view('/finance');
 assert.equal(withdrawal.name,offer.name);
 const post=(i=0,extra={})=>s.call('/finance',i,{actionRef:withdrawal.actionRef,...extra});
 assert.equal((await post(1)).status,409);
 assert.equal((await post(0,{approval:s.proof.approval})).status,400);
 assert.deepEqual(await (await s.call('/finance',1)).json(),{bill:null,offer:null});
 // A revoked licence prevents checkout but cannot force an application to stay open.
 await recordFamilyRight(db,s.q,{...s.m,op:'revoke',verified:true,prior:'driver',evidence:'revoked'},familyLicenceOffice);
 const noOffer=await s.call('/finance');
 assert.equal(noOffer.status,409);
 assert.deepEqual(await noOffer.json(),{offer:null,bill:null,withdrawal});
 const a=post();s.restart();
 const results=await Promise.all([a,post()].map(async r=>await (await r).json()));
 assert.ok(results.every(r=>r.ok));assert.equal(results.filter(r=>!r.replayed).length,1);
 s.restart();
 assert.deepEqual(await (await post()).json(),{ok:true,replayed:true});
 assert.equal((await s.call('/finance',0,{actionRef:offer.actionRef})).status,409);
 assert.equal((await s.publish()).status,'replayed');
 assert.deepEqual(await s.view('/finance'),{bill:null,offer:null});
 assert.equal((await db.prepare('SELECT count(*) n FROM world63_family_market_cancel_v1').first()).n,1);
 assert.deepEqual(await s.read(),initial);
 assert.deepEqual((await db.prepare('PRAGMA foreign_key_check').all()).results,[]);
}
if(national)test('two independent players and workers, revoked licence, lost response and reload',t=>personal(t));

if(national)test('when the original bank exceeds the approved interest cap only withdrawal remains possible',async t=>{
 const s=await fixture(t),before=await s.read();
 s.files.playerOrder.finance.maximumInterest=8;
 assert.equal((await s.publish()).status,'recorded');
 const attempt=await s.call();
 assert.equal(attempt.status,409);
 const {offer,withdrawal}=await attempt.json();
 assert.equal(offer,null);
 assert.equal((await s.call(withdrawal.actionRef)).status,200);
 assert.deepEqual(await (await s.call()).json(),{bill:null,offer:null});
 assert.deepEqual(await s.read(),before);
});

if(national)test('withdrawal just before the checkout batch rolls back every bank event and cannot be replaced',async t=>{
 const s=await fixture(t),db=s.env.XILE_DB,initial=await s.read();
 await s.publish();
 const {offer}=await (await s.call()).json();
 const batch=db.batch.bind(db);
 let cancelled=false;
 t.mock.method(db,'batch',async statements=>{
  if(!cancelled){
   cancelled=true;
   s.files.withdrawal=cancel(s,'office-void');
   assert.equal((await s.publish('withdrawal')).status,'recorded');
  }
  return batch(statements);
 });
 await s.atDealer();
 assert.equal((await s.call(offer.actionRef)).status,409);
 assert.ok(cancelled);assert.deepEqual(await s.read(),initial);
 assert.equal((await s.publish('withdrawal')).status,'replayed');
 s.files.withdrawal=cancel(s,'other-receipt');
 await assert.rejects(s.publish('withdrawal'));
 Object.assign(s.files.playerOrder,{approval:'new-application',receipt:'new-application'});
 assert.equal((await s.publish()).status,'recorded');
 s.files.withdrawal={...cancel(s,'office-void'),approval:'new-application'};
 await assert.rejects(s.publish('withdrawal'));
 assert.throws(()=>s.db.exec("INSERT OR REPLACE INTO world63_family_market_cancel_v1 VALUES('new-application','office-void')"),
  /family_market_duplicate/);
 assert.deepEqual(await s.read(),initial);
 assert.equal(s.db.prepare('SELECT count(*) n FROM world63_family_market_cancel_v1').get().n,1);
});

if(national)test('after a paid cash order neither the old action nor an owner receipt can reverse title',async t=>{
 const s=await fixture(t,false);
 assert.equal((await s.publish()).status,'recorded');
 const {offer,withdrawal}=await (await s.call()).json();
 assert.equal(offer.loan,null);
 await s.atDealer();assert.equal((await s.call(offer.actionRef)).status,200);
 const paid=await s.read();
 assert.ok(paid.car&&paid.stock===1&&paid.loans===0);
 assert.equal((await s.call(withdrawal.actionRef)).status,409);
 s.files.withdrawal=cancel(s,'late-receipt');
 await assert.rejects(s.publish('withdrawal'));
 assert.deepEqual(await s.read(),paid);
});

async function npc(t,db,initialize){
 const {stageNpcPurchase,familyNpcBuyer}=await import('./world63-family-mobility-npc-purchase.mjs');
 const {advanceNpcBuyer,familyNpcWalkAuthority}=await import('./world63-family-mobility-npc-walk.mjs');
 const {readFormalSceneTopology,formalMotionContextAuthority}=await import('./world63-pop-formal-local-scene-feed.mjs');
 const f=await oneWorld(t,[0,1]);
 if(db)await initialize(db,f.e);
 await initializeAssembly(db??f.store,db?null:f.e.db);
 const s=f.on(db??f.store),[row,other]=f.rows;
 const {files,apply,prepare,advance,page}=serviceFixture(f,s);
 await s.payroll();await prepare(row);
 const approval=files.get(row.ordinal).opportunity.receipt;
 const before=()=>s.read(`SELECT
   (SELECT sum(deposit) FROM bank_accounts) money,
   (SELECT count(*) FROM world63_family_dealer_notes_v1) loans,
   (SELECT count(*) FROM world63_family_stock_sales_v1) sales,
   (SELECT count(*) FROM society_receipts WHERE command='npc-vehicle-buy') paid,
   (SELECT count(*) FROM users) players,
   (SELECT count(*) FROM ${familyQueue}) jobs`);
 const initial=await before();
 assert.equal((await apply(row,'opportunity')).status,'queued');
 assert.equal((await before()).jobs,1);
 const p=await s.pin(),topology=await readFormalSceneTopology(s.env,p,formalMotionContextAuthority);
 const q={...p,...topology,...row.m,nowMs:Date.now(),world:topology.map,peers:[],city:0,householdId:row.householdId};
 const staged=await stageNpcPurchase(s.db,q,approval,familyNpcBuyer);
 await advanceNpcBuyer(s.db,{...q,nowMs:Date.now()},{approval,direction:'hold',sequence:0,request:crypto.randomUUID()},
  familyNpcWalkAuthority);
 const request={approval,receipt:'withdraw-npc',verified:true,consent:true,withdrawalApproved:true};
 files.get(other.ordinal).withdrawal=request;
 await assert.rejects(apply(other,'withdrawal'));
 for(const changes of [{withdrawalApproved:false},{consent:false},{receipt:approval},{modelOnly:true},
  {automaticPurchaseApproved:true},{receipt:'self-reserved'},{generation:5}]){
  files.get(row.ordinal).withdrawal={...request,...changes};
  await assert.rejects(apply(row,'withdrawal'));
 }
 assert.equal((await before()).jobs,1);
 files.get(row.ordinal).withdrawal=request;
 const results=await Promise.all([apply(row,'withdrawal'),apply(row,'withdrawal')]);
 assert.deepEqual(results.map(r=>r.status).sort(),['recorded','replayed']);
 assert.deepEqual(await before(),initial);
 await assert.rejects(staged.confirm());
 assert.equal((await advance({kind:'buyer'})).status,'idle');
 const later=await page();
 assert.equal(later.counts.queued,0);
 assert.equal((await s.read('SELECT count(*) n FROM world63_family_market_cancel_v1')).n,1);
 assert.equal((await s.read('SELECT count(*) n FROM world63_family_dealer_grants_v1')).n,1);
 assert.deepEqual(await before(),initial);
 assert.deepEqual((await s.db.prepare('PRAGMA foreign_key_check').all()).results,[]);
}

if(national&&regional)test('an approved NPC withdrawal invalidates a staged loan purchase and clears only its pending job',t=>npc(t));
if(national&&regional&&process.env.MINIFLARE_MODULE)test('Workerd D1 resolves an in-flight NPC sale and two player workers against durable withdrawal evidence',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',
  d1Persist:false,d1Databases:{P:'signed',N:'registered'}});
 t.after(()=>mf.dispose());
 await personal(t,await mf.getD1Database('P'),initializeFamilyD1);
 await npc(t,await mf.getD1Database('N'),initializeFamilyD1);
});
