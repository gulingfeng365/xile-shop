import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {national} from '../../site/city2d-grid.js';
import {origin} from './world63-family-mobility-gateway-fixture.mjs';
import {createFamilyVehicleRuntime,familyRuntimeAuthority} from './world63-family-mobility-runtime.mjs';
import {runtimeFixture} from './world63-family-mobility-runtime-fixture.mjs';
import {returnSamples,end} from './world63-family-mobility-driving-fixture.mjs';
import {presence} from './presence.mjs';
import {approveFamilyUse} from './world63-family-mobility-assignment.mjs';

test('server-only assembly preserves the original Worker, exports no approval or dispatch HTTP endpoint',async()=>{
 const event=Symbol('scheduled'),site={scheduled:event,fetch:async(req,env,ctx)=>{
  assert.equal(ctx.current,env.key);return new Response('original');
 }};
 const args={site,manifestId:'test'};
 assert.equal(createFamilyVehicleRuntime(args),null);
 assert.equal(createFamilyVehicleRuntime({site},familyRuntimeAuthority),null);
 const {worker,step}=createFamilyVehicleRuntime(args,familyRuntimeAuthority);
 assert.equal(worker.scheduled,event);
 assert.equal(worker.step,undefined);assert.equal(typeof step,'function');
 const r=await worker.fetch(new Request(origin+'/api/user'),{key:3},{current:3});
 assert.equal(await r.text(),'original');
 await assert.rejects(approveFamilyUse({},'test',{}));
});

async function buy(s){
 const before=(await s.view()).summary;
 assert.deepEqual(before,{registered:0,rentals:0,parked:0,mapVehicles:null,modes:['walk'],licenceRemainingMs:86400000});
 assert.equal((await s.view('',1)).summary.licenceRemainingMs,null);
 const {offer}=await s.view('/finance');
 const confirm=()=>s.call('/finance',0,{actionRef:offer.actionRef});
 assert.equal((await confirm()).status,409);
 assert.equal((await s.read()).stock,0);
 await s.atDealer();
 const a=await Promise.all([confirm(),confirm()]);
 assert.deepEqual(a.map(r=>r.status),[200,200]);
 s.restart();
 assert.equal((await confirm()).status,200);
 const v=await s.read();
 assert.equal(v.loans,1);assert.equal(v.stock,1);assert.equal(v.liens,1);
 assert.equal(v.deposit,5000);
 const summary=(await s.view()).summary;
 assert.deepEqual(summary,{registered:1,rentals:0,parked:1,mapVehicles:null,modes:['walk'],licenceRemainingMs:86400000});
 return v.car;
}

async function enter(s){
 const plan=await s.plan();
 await assert.rejects(s.approve(plan));
 await s.license();
 await assert.rejects(s.approve({...plan,driver:{...plan.driver,generation:3}}));
 await assert.rejects(s.approve({...plan,vehicleInstanceId:'unrelated'}));
 await assert.rejects(s.approve({...plan,intent:{...plan.intent,pose:end}}));
 const approved=await Promise.all([s.approve(plan),s.approve(plan)]);
 assert.deepEqual(approved.map(a=>a.replayed).sort(),[false,true]);
 await assert.rejects(s.approve({...plan,selectionId:'simultaneous'}));
 const owner=await s.view('/use');
 assert.equal(owner.phase,'available');
 assert.equal((await s.view('/use',1)).phase,'waiting');
 const waiting=(await s.view('',1)).summary;
 assert.equal(waiting.licenceRemainingMs,86400000);assert.deepEqual(waiting.modes,['walk']);
 assert.equal((await s.call('/use',1,{actionRef:owner.actions.grant})).status,409);
 await s.send(0,'grant');
 assert.ok((await s.view('',1)).summary.modes.includes('car'));
 await assert.rejects(s.release(),/family_in_use/);
 assert.equal((await s.view('/use',1)).phase,'offered');
 const prepare=(await s.view('/use',1)).actions.preparePickup;
 await s.stand();
 assert.equal((await s.call('/use',1,{actionRef:prepare})).status,200);
 const depart=(await s.view('/use',1)).actions.depart;
 await s.sit();
 assert.equal((await s.call('/use',1,{actionRef:depart})).status,200);
 await assert.rejects(s.release(),/family_in_use/);
 s.restart();
 const moving=await s.view('/use',1);
 assert.deepEqual(moving.drive,{pose:end,sequence:0});
 assert.equal((await s.view('/use',0)).drive,null);
 const point=returnSamples()[0],ref={actionRef:moving.actions.sample};
 await presence(s.env.XILE_DB,s.driver,{room:'street',vehicle:true,driving:true,style:'compact',...point},
  Date.now(),s.q.worldMs,()=>null);
 const responses=await Promise.all([s.call('/use',1,ref),s.call('/use',1,ref)]);
 assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
 assert.deepEqual((await s.view('/use',1)).drive,{pose:point,sequence:1});
 const actual=(await s.view('',1)).summary;
 assert.equal(actual.registered,1);assert.equal(actual.parked,0);assert.equal(actual.mapVehicles,null);
 assert.ok(actual.modes.includes('car'));
}

async function journey(s){
 const car=await buy(s);
 await enter(s);
 const {bill}=await s.view('/finance');
 const pay={actionRef:bill.options.find(o=>o.kind==='advance').actionRef};
 assert.equal((await s.call('/finance',1,pay)).status,409);
 assert.equal((await s.call('/finance',0,pay)).status,200);
 assert.equal((await s.call('/finance',0,pay)).status,200);
 const state=await s.read();
 assert.equal(state.paid,51);assert.equal(state.payments,1);assert.equal(state.car,car);
 assert.equal((await s.view('/use',1)).drive.sequence,1);
 assert.deepEqual((await s.env.XILE_DB.prepare('PRAGMA foreign_key_check').all()).results,[]);
}

if(national)test('one signed worker and original bank go from zero cars to credit, sharing, actual movement and repayment',async t=>{
 const s=await runtimeFixture();t.after(s.close);
 for(const path of ['/issue','/approve','/dispatch','/finance/','/drive','/stock']){
  assert.equal((await s.call(path)).status,404);
 }
 assert.equal((await s.call('',3)).status,401);
 assert.equal((await s.call('',0,{quoteRef:'b'.repeat(64)})).status,405);
 assert.equal((await s.call('/finance',0,null,{'X-Xile-Map-Mode':'local'})).status,400);
 assert.equal((await s.call('/finance',0,{actionRef:'c'.repeat(64)},{origin:'https://other.invalid'})).status,403);
 assert.equal((await s.call('/use')).status,404);
 await journey(s);
});

if(national)test('cancel the activity before consent and do not accept a previously shown grant',async t=>{
 const s=await runtimeFixture();t.after(s.close);
 await buy(s);await s.license();
 const p=await s.plan();
 await s.approve(p);
 const old=await s.view('/use');
 assert.equal((await s.release()).replayed,false);assert.equal((await s.release()).replayed,true);
 assert.equal((await s.call('/use',0,{actionRef:old.actions.grant})).status,404);
 assert.equal((await s.approve(p)).replayed,true);
 assert.equal((await s.call('/use')).status,404);
 await s.approve({...p,selectionId:'new-request'});
 assert.equal((await s.call('/use',0,{actionRef:old.actions.grant})).status,409);
 assert.equal(s.db.prepare('SELECT count(*) n FROM world63_family_vehicle_keys_v1').get().n,0);
});
if(national&&process.env.MINIFLARE_MODULE)test('Workerd D1 uses the same purchased car, same bank and second signed participant',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',d1Persist:false,d1Databases:{DB:'runtime'}});
 t.after(()=>mf.dispose());
 const s=await runtimeFixture({d1:await mf.getD1Database('DB'),initialize:initializeFamilyD1});t.after(s.close);
 await journey(s);
});

if(national)test('independent Worker instances reconcile the same order after simultaneous submissions',async t=>{
 const s=await runtimeFixture();t.after(s.close);
 const {offer:{actionRef}}=await s.view('/finance');
 await s.atDealer();
 const post=()=>s.call('/finance',0,{actionRef});
 const first=post();s.restart();
 const responses=await Promise.all([first,post()]);
 assert.ok(responses.some(r=>r.ok)&&responses.every(r=>r.ok||r.status===409));
 s.restart();
 assert.equal((await (await post()).json()).replayed,true);
 const {stock,loans,liens,events,deposit}=await s.read();
 assert.deepEqual([stock,loans,liens,events,deposit],[1,1,1,1,5000]);
});

if(national)test('owner-confirmed renewal, unchanged physical car and no silent extra consent',async t=>{
 const {offerFamilyRenewal,familyActivityOffice}=await import('./world63-family-mobility-assignment.mjs');
 const {readState,writeState}=await import('./storage.mjs');
 const {advance}=await import('./model.mjs');
 const s=await runtimeFixture();t.after(s.close);
 await buy(s);await enter(s);
 const position=(await s.view('/use',1)).drive;
 const db=s.env.XILE_DB,previous=s.q.worldMs+3600000;
 const request={selectionId:'family-school',evidence:'late-approval',verified:true,previous,expires:previous+900000};
 const offer=(p=request)=>offerFamilyRenewal(s.env,'test',p,familyActivityOffice);
 await assert.rejects(offer());
 const {state,previous:old,version}=await readState(db);
 advance(state,previous,new Map());
 await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind('',crypto.randomUUID(),'clock',0,version+1,previous),...writeState(db,state,version+1,old)]);
 Object.assign(s.clock,{worldMs:previous+125,motionMs:previous,revision:s.clock.revision+1});
 assert.equal((await s.view('/use',1)).phase,'expired');
 assert.deepEqual((await s.view('',1)).summary.modes,['walk']);
 assert.equal((await s.view('/use')).actions.renew,undefined);
 await assert.rejects(offer({...request,expires:previous+7200000}));
 assert.equal((await offer()).replayed,false);
 assert.equal((await offer()).replayed,true);
 assert.equal((await s.view('/use',1)).phase,'expired');
 assert.deepEqual((await s.view('',1)).summary.modes,['walk']);
 await s.send(0,'renew');
 assert.ok((await s.view('',1)).summary.modes.includes('car'));
 const restored=await s.view('/use',1);
 assert.equal(restored.phase,'driving');
 assert.deepEqual(restored.drive,position);
 assert.equal((await s.read()).loans,1);
});

if(national)test('a signed viewer sees only their own eligibility and loses driving access on suspension while the title stays',async t=>{
 const {recordFamilyRight,familyLicenceOffice}=await import('./world63-family-mobility-rights.mjs');
 const s=await runtimeFixture();t.after(s.close);
 const original=await buy(s);
 await s.license();
 const plan=await s.plan();
 await s.approve(plan);await s.send(0,'grant');
 const old=(await s.view('/use',1)).actions.preparePickup;
 assert.ok(old);
 assert.ok((await s.view('',1)).summary.modes.includes('car'));
 const current=await s.plan();
 const q={...s.q,worldVersion:current.worldVersion,worldMs:current.worldMs};
 await recordFamilyRight(s.env.XILE_DB,q,{...plan.driver,verified:true,op:'revoke',evidence:'suspended',prior:'borrower'},
  familyLicenceOffice);
 s.restart();
 const own=await s.view(),shared=await s.view('',1);
 assert.equal(own.summary.licenceRemainingMs,86400000);
 assert.equal(shared.summary.licenceRemainingMs,null);
 assert.deepEqual(shared.summary.modes,['walk']);
 assert.equal(shared.summary.parked,1);
 assert.equal(shared.summary.registered,1);
 assert.equal((await s.view('/use',1)).actions.preparePickup,undefined);
 assert.equal((await s.call('/use',1,{actionRef:old})).status,409);
 assert.equal((await s.read()).car,original);
 for(const privateField of [plan.driver.cid,'borrower','suspended',s.driver,original])
  assert.ok(!JSON.stringify([own,shared]).includes(privateField));
 await s.send(0,'revoke');
});
