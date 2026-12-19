import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from './preview.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {world63CutoverRouter} from './world63-cutover-router.mjs';
import {generate} from '../../site/city2d-build-model.js';
import {apartment,wards} from '../../site/city2d-atlas.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {national} from '../../site/city2d-grid.js';

(national?test:test.skip)('a valid ordinary lease and no furniture orders expose the original room only',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [resident,visitor]=await Promise.all([guest(env.db,800),guest(env.db,800)]);
 const now=120*shiftMs,unit=wards.findIndex(x=>x.city===0),room=apartment(unit).id+':1';
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:now,motionMs:0,revision:17,rate:1.5,paused:false})}});
 const state=create(now);
 for(const [i,actor] of [resident,visitor].entries())state.people[actor.id]={...newBlankPlayer(),cid:'fixture-empty-housing-'+i,generation:1};
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 await env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind('','national-initial-world.formal.v2','initial-national-world',0,2,now),...writeState(env.XILE_DB,state,2)]);
 const app=world63CutoverRouter(world63OwnerEntry({})),origin='https://housing-template-fixture.invalid',route='/api/world/world63/home-build';
 const send=(actor,path,body)=>app.fetch(new Request(origin+path,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{'X-Xile-Map-Mode':'national-63',origin,'content-type':'application/json',cookie:'__Host-xile_session='+actor.token}
 }),env);
 // Fixture setup uses the existing authorized rent action; every operation
 // under test after setup is GET, with no purchase or layout change.
 const leased=await send(resident,'/api/world/world63/society',{type:'lease',unit,request:'empty-fixture-official-rent'});
 assert.equal(leased.status,200,await leased.clone().text());
 const rental=await leased.json();
 assert.equal(rental.me.lease.unit,unit);assert.equal(rental.account.deposit,740);
 assert.equal(env.db.prepare('SELECT count(*) n FROM orders').get().n,0);
 const take=()=>JSON.stringify(Object.fromEntries(['orders','order_items','wallet_ledger','bank_accounts',
  'society_world','society_entities','society_receipts'].map(x=>[x,env.db.prepare('SELECT * FROM '+x+' ORDER BY rowid').all()])));
 const before=take();
 const view=await send(resident,route);
 assert.equal(view.status,200);
 assert.match(view.headers.get('Cache-Control'),/private.*no-store/);
 const obj=await view.json(),{layoutScope,...shape}=obj;
 assert.match(layoutScope,/^[a-f0-9]{64}$/);
 assert.deepEqual(shape,{unit:room,city:0,revision:0,canEdit:true,plan:generate(room)});
 assert.ok(obj.plan.items.length>0,'template furnishings are bound to this room, not buyer inventory');
 assert.equal((await send(visitor,route)).status,403);
 assert.equal((await send(resident,route+'?unit=999')).status,400);
 assert.equal((await send(resident,'/__isolated/furniture/location?order=fixture')).status,404);
 assert.equal((await send(resident,'/__isolated/furniture/move')).status,404);
 assert.equal(take(),before,'read-only original room preview and unsupported routes write nothing');
});
