import assert from 'node:assert/strict';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {apartment} from '../../site/city2d-atlas.js';
import {create,act} from './model.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';

test('residential authority follows raw world clock, not the independent motion clock or a claimed parking slot',async t=>{
 const env=sandbox(),start=shiftMs*120,where=18;
 const clock={protocol:'world63-dual-phase-v1',worldMs:start,motionMs:start,revision:11,rate:1.5,paused:false};
 t.after(()=>env.db.close());
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
   WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const user=await guest(env.db,2000);
 const state=create(start);act(state,user.id,{type:'lease',unit:where});
 Object.assign(state.people[user.id],{cid:'independent-fixture-resident',generation:1});
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 await env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
   .bind('','national-initial-world.formal.v2','initial-national-world',0,2,start),...writeState(env.XILE_DB,state,2)]);
 const api='https://example.invalid/api/world/world63/home-build',w=world63OwnerEntry([]);
 const get=(query='')=>w.fetch(new Request(api+query,{headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+user.token}}),env);
 const boundary=state.people[user.id].lease.until*shiftMs;
 const saved=env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(user.id).body;
 clock.worldMs=boundary-1;clock.motionMs=boundary+100000;
 const still=await get();assert.equal(still.status,200,await still.clone().text());
 const view=await still.json();
 assert.equal(view.unit,apartment(where).id+':1');
 assert.deepEqual(Object.keys(view).sort(),['canEdit','city','layoutScope','plan','revision','unit']);
 assert.equal((await get('?bayId=claimed')).status,400);
 clock.worldMs=boundary;clock.motionMs=start;
 const expired=await get();assert.equal(expired.status,403);assert.equal((await expired.json()).code,'lease');
 assert.equal(env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(user.id).body,saved);
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM sqlite_schema WHERE type='table' AND name LIKE '%park%'").get().n,0);
 assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user.id).deposit,2000);
});
