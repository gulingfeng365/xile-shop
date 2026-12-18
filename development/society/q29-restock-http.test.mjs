import assert from 'node:assert/strict';
import test from 'node:test';
import {sandbox,guest} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {readState} from './storage.mjs';
import {districtSites} from '../../site/city2d-development.js';
import {shiftMs} from '../../site/city2d-jobs.js';

test('formal shop restock: late DB failure is atomic, same HTTP request spends once',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const owner=await guest(env.db,100);
 const worldMs=shiftMs*1000;
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs,motionMs:Math.floor(worldMs/50),rate:1.5,paused:false,revision:3,protocol:'world63-dual-phase-v1'})}});
 const state=create(worldMs),{id,city}=districtSites[0];
 state.people[owner.id]=newBlankPlayer();
 state.development={[id]:{kind:1,phase:'open'}};
 state.enterprises={[id]:{kind:1,number:'fixture-counter',owner:owner.id,open:true,cash:100,stock:0,sales:0,price:18,journal:[]}};
 const supplier=city*12+6,carrier=city*12+8;
 Object.assign(state.firms[supplier],{stock:100,open:true,sealed:0});
 Object.assign(state.firms[carrier],{open:true,sealed:0});
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const app=world63OwnerEntry({}),api='/api/world/world63/society',host='https://fixture-restock.invalid';
 const post=(path,body)=>app.fetch(new Request(host+path,{method:'POST',headers:{
  Cookie:'__Host-xile_session='+owner.token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
  body:JSON.stringify(body)}),env);
 assert.equal((await post(api+'/presence',{room:id+':1',x:420,y:250,vehicle:false})).status,200);
 const request='fixture-restock-replay';
 const body={type:'enterprise',id,op:'order',request};
 const pick=async()=>{
  const {state:s,version}=await readState(env.XILE_DB);
  const receipts=env.db.prepare('SELECT delta FROM society_receipts WHERE actor=? AND request_id=?').all(owner.id,request).map(r=>r.delta);
  const bank=env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(owner.id).deposit;
  const shop=s.enterprises[id];
  return {version,bank,receipts,cash:[shop.cash,s.firms[supplier].cash,s.firms[carrier].cash],stock:[shop.stock,s.firms[supplier].stock],delivery:shop.delivery??null};
 };
 const before=await pick();
 env.db.exec("CREATE TEMP TRIGGER restock_late_failure BEFORE INSERT ON society_world BEGIN SELECT RAISE(ABORT,'fixture_late_failure'); END;");
 assert.equal((await post(api,body)).status,503);
 assert.deepEqual(await pick(),before);
 env.db.exec('DROP TRIGGER restock_late_failure;');
 const posted=await post(api,body);
 assert.equal(posted.status,200);
 const after=await pick();
 assert.deepEqual(after.cash.map((n,i)=>n-before.cash[i]),[-48,36,12]);
 assert.equal(after.bank,before.bank);
 assert.deepEqual(after.receipts,[0]);
 const replay=await post(api,body);
 assert.equal(replay.status,200);assert.equal((await replay.json()).replay,true);
 assert.deepEqual(await pick(),after);
 const conflict=await post(api,{...body,op:'open'});
 assert.equal(conflict.status,409);
 assert.deepEqual(await pick(),after);
});
