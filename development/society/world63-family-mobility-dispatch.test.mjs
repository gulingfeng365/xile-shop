import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {national} from '../../site/city2d-grid.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {npcFixture} from './world63-family-mobility-npc-fixture.mjs';
import {creditFixture,charges} from './world63-family-mobility-credit-fixture.mjs';
import {dispatchFixture} from './world63-family-mobility-dispatch-fixture.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {createFamilyDispatch,readDispatchPin,familyDispatchAuthority} from './world63-family-mobility-dispatch.mjs';
import {cancelFamilyPurchase,familyMarketOffice} from './world63-family-mobility-market.mjs';
import {stageNpcPurchase,familyNpcBuyer} from './world63-family-mobility-npc-purchase.mjs';

async function round(f){
 const {env,step,controls,jobs}=dispatchFixture(f.db);
 assert.equal(createFamilyDispatch({manifestId:'test'}),null);
 assert.equal(await readDispatchPin(env,'test'),null);
 const pin=await readDispatchPin(env,'test',familyDispatchAuthority);
 assert.equal(pin.worldMs,f.q().worldMs);
 assert.equal(await readFormalSceneTopology(env,pin),null);
 assert.equal(await readFormalSceneTopology(env,{...pin,worldVersion:pin.worldVersion-1},formalMotionContextAuthority),null);
 const map=await readFormalSceneTopology(env,pin,formalMotionContextAuthority);
 assert.equal(map.topologyHash,f.q().topologyHash);
 assert.equal((await jobs()).length,1);
 await f.approve();
 const pending=await jobs();
 controls.paused=true;
 assert.equal((await step()).status,'unavailable');controls.paused=false;controls.lag=300001;
 assert.equal((await step()).status,'unavailable');controls.lag=125;
 assert.equal((await step('buyer',62)).status,'idle');
 assert.deepEqual(await jobs(),pending);
 const results=await Promise.all([step(),step('buyer',0)]);
 assert.deepEqual(results.map(r=>r.status).sort(),['idle','purchased']);
 const bought=await f.read();
 assert.equal(bought.stock,1);assert.equal(bought.deposit,35000);
 assert.equal((await jobs())[0].kind,'payment');
 assert.equal((await step()).status,'idle');
 assert.equal((await step('payment')).status,'idle');
 for(let i=0;i<charges.length;i++){
  await f.age(i+1);
  if(!i){
   controls.paused=true;assert.equal((await step('payment')).status,'unavailable');controls.paused=false;
  }
  const outcomes=await Promise.all([step('payment',0),step('payment')]);
  assert.deepEqual(outcomes.map(v=>v.status).sort(),['idle','paid']);
  const {car,deposit,users,players}=await f.read();
  assert.deepEqual([car,deposit,users,players],[bought.car,35000-charges.slice(0,i+1).reduce((a,b)=>a+b),0,0]);
 }
 assert.deepEqual(await jobs(),[]);assert.equal((await f.debt()).outstanding,0);
}
if(national)test('national + city dispatch race one sale and six collections under the official processed clock',async t=>{
 await round(await creditFixture(t));
});
if(national)test('a car arriving after the quote blocks both delivery and onward parking at final commit',async t=>{
 for(const home of [false,true]){
  const f=await npcFixture(t),before=await f.read(),q=f.q();
  const ticket=await stageNpcPurchase(f.store,q,f.approval,familyNpcBuyer);
  const id=crypto.randomUUID();
  f.e.db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(id,id);
  const bay=home?(await import('./world63-family-mobility-checkout-fixture.mjs')).privateBay:
   chooseRegisteredDepotBay(q.world,{city:0,model:1}).pickup;
  await f.step();
  f.e.db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)')
   .run(id,'visitor','street',Math.round(bay.x),Math.round(bay.y),1,Date.now());
  await assert.rejects(ticket.confirm());
  assert.deepEqual({...await f.read()},{...before,users:before.users+1});
 }
});
if(national)test('a revoked order is unqueued, absence of an original scene cannot synthesize an NPC',async t=>{
 const f=await npcFixture(t);
 const {step,jobs}=dispatchFixture(f.store);
 f.e.db.exec("UPDATE society_world SET body=json_set(body,'$.works',json('{\"test\":1}'))");
 const before=await f.read();
 assert.equal((await step()).status,'held');
 assert.deepEqual(await f.read(),before);
 assert.equal(f.e.db.prepare("SELECT count(*) n FROM world63_formal_motion_receipts").get().n,1);
 assert.equal((await jobs())[0].attempts,1);
 await cancelFamilyPurchase(f.store,{approval:f.approval,evidence:'stop'},familyMarketOffice);
 assert.deepEqual(await jobs(),[]);
});
if(national&&process.env.MINIFLARE_MODULE)test('Workerd D1 service reads formal map and clock without any player',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',d1Persist:false,d1Databases:{DB:'dispatch'}});
 t.after(()=>mf.dispose());
 const f=await creditFixture(t,{install:false}),db=await mf.getD1Database('DB');
 await initializeFamilyD1(db,f.e);await f.migrate(db);await round(f.on(db));
});
if(national)test('walking from an existing distant head arrives in contiguous real steps and only then purchases',async t=>{
 const f=await npcFixture(t,{offset:[-160,0]}),{step}=dispatchFixture(f.store);
 assert.equal((await step()).status,'stationary');
 const history=()=>f.e.db.prepare("SELECT * FROM world63_formal_motion_receipts WHERE subject_kind='generated-npc' ORDER BY expected_seq").all();
 const origin=history()[0];
 let prior=history().at(-1),moved=0,success=false;
 for(let i=0;i<32;i++){
  // Actual server time between voluntary movements. No fixture teleport.
  await new Promise(resolve=>setTimeout(resolve,310));
  const {status}=await step();
  const next=history().at(-1);
  assert.equal(next.expected_seq,prior.expected_seq+1,status);
  assert.deepEqual([next.x0,next.y0],[prior.x,prior.y]);
  if(status==='purchased'){success=true;break}
  assert.ok(['stationary','walking'].includes(status),status);
  assert.equal((await f.read()).sales,0);
  if(status==='walking'){
   moved++;
   assert.ok(next.x>prior.x&&next.x-prior.x<=80);
   assert.equal(next.y,origin.y);
  }
  prior=next;
 }
 assert.ok(success&&moved>=2);
 assert.equal((await f.read()).sales,1);
});
