import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {connections} from '../site/city2d-hubs.js';
import {createIsolatedRailSale} from '../development/society/rail-sale-isolated.mjs';
import {isolatedG102SupplyTag as scope,resolveIsolatedG102Supply} from '../development/society/rail-sale-supply-isolated.mjs';

const real=connections.find(l=>l.name==='G102'&&l.mode==='高铁');
const [west,lake]=real.path;
const setup=({from=west,to=lake}={})=>{
 const id='qa-g102-1',revision='qa-offer-1',motionRevision=8;
 const registration={scope,id,revision,line:real.name,from,to,serviceCoach:'qa-coach-1'};
 const departMotion=90_000,arriveMotion=departMotion+real.seconds*1000;
 return {id,connections,sample:{worldMs:1_802_480_205_842,motionMs:17_000,revision:motionRevision,
  paused:false,protocol:'world63-dual-phase-v1',rate:1.5},
  schedule:{...registration,motionRevision,departMotion,arriveMotion},
  manifest:{...registration,seats:['1A','8F']},
  policy:{...registration,fare:31,fareRule:'qa-fare-only',currency:'联邦币'}}
};

test('G102 supply respects actual route, seats separately registered and the motion clock',()=>{
 const legs=[setup(),setup({from:lake,to:west})];
 for(const x of legs){
  const r=resolveIsolatedG102Supply(x);
  assert.equal(r.code,'isolated-supply-available');
  assert.equal(r.row.from,x.schedule.from);assert.equal(r.row.to,x.schedule.to);
  assert.deepEqual(r.row.seats,['1A','8F']);
  assert.equal(r.row.arriveMotion-r.row.departMotion,real.seconds*1000);
  assert.equal(r.row.roster,undefined);assert.equal(r.row.scope,undefined);
  assert.equal(resolveIsolatedG102Supply({...x,sample:{...x.sample,worldMs:x.sample.worldMs+86_400_000}}).code,r.code);
  for(const [patch,reason] of [
   [{sample:null},'clock-unverified'],
   [{sample:{...x.sample,paused:true,rate:0}},'clock-unverified'],
   [{sample:{...x.sample,revision:9}},'schedule-unverified'],
   [{schedule:null},'schedule-unverified'],
   [{schedule:{...x.schedule,to:x.schedule.from}},'schedule-unverified'],
   [{sample:{...x.sample,motionMs:x.schedule.departMotion}},'departure-passed'],
   [{manifest:null},'inventory-unverified'],
   [{manifest:{...x.manifest,revision:'another-commit'}},'inventory-unverified'],
   [{manifest:{...x.manifest,serviceCoach:'different-coach'}},'inventory-unverified'],
   [{manifest:{...x.manifest,seats:['1E']}},'inventory-unverified'],
   [{manifest:{...x.manifest,seats:['1A','1A']}},'inventory-unverified'],
   [{manifest:{...x.manifest,seats:[]}},'inventory-empty'],
   [{policy:null},'fare-policy-unverified'],
   [{policy:{...x.policy,fare:0}},'fare-policy-unverified'],
   [{policy:{...x.policy,to:x.schedule.from}},'fare-policy-unverified']]){
   assert.deepEqual(resolveIsolatedG102Supply({...x,...patch}),{code:'not-on-sale',reason,row:null});
  }
 }
});

test('unregistered inventory remains not-on-sale at the existing checkout request boundary; no order or balance write',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('CREATE TABLE rail_demo_wallet(uid TEXT PRIMARY KEY,coins INTEGER);'+
  'CREATE TABLE rail_demo_orders(uid TEXT,cid TEXT,generation INTEGER,departure TEXT,request_key TEXT,quote TEXT,ticket TEXT,seat TEXT,fare INTEGER,line TEXT,origin TEXT,destination TEXT)');
 let records=setup();
 const getSupply=id=>resolveIsolatedG102Supply({...records,id}).row;
 const api=createIsolatedRailSale({isolation:'ephemeral-local-only',connections,db,
  authorize:()=>({uid:'qa-uid',cid:'qa-cid',generation:1}),clock:()=>records.sample,departure:getSupply});
 const payload={op:'quote',id:records.id,line:records.schedule.line,from:west,to:lake};
 const preview=()=>api(new Request('http://127.0.0.1/api/world/rail-checkout',{method:'POST',
  headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}));
 const ready=await preview();
 assert.equal(ready.status,200);assert.equal((await ready.json()).seatsRemaining,2);
 records={...records,manifest:null};
 const closed=await preview();
 assert.equal(closed.status,409);assert.deepEqual(await closed.json(),{code:'not-on-sale'});
 assert.equal(db.prepare('SELECT count(*) AS n FROM rail_demo_orders').get().n,0);
 assert.equal(db.prepare('SELECT count(*) AS n FROM rail_demo_wallet').get().n,0);
});
