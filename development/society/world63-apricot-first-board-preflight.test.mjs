import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {hash} from './worker.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {apricotBusAt,compileApricotBus} from '../../site/city2d-physical-bus.js';

test('unwired 6 路 does not turn its genuine open door into a first ride in the official entry',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox();t.after(()=>env.db.close());
 const live=expand(region(simulate(0)),0,()=>{}),route=compileApricotBus(live);
 assert.equal(route.key,'apricot-north-bus:06');
 const motionMs=Math.ceil(route.cycleMs*113+1000),bus=apricotBusAt(motionMs,route);
 assert.ok(bus?.stopped);assert.equal(bus.atStop,'杏花北苑');assert.equal(bus.nextStop,'杏花北苑西南站');
 const worldMs=shift(1_802_480_205_842,motionMs), clock={worldMs,motionMs,rate:1.5,paused:false,
  protocol:'world63-dual-phase-v1',revision:3};
 function shift(start,amount){return start+Math.floor(amount*3/2)}
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const qa=await guest(env.db,100),state=create(worldMs);
 const cid='fixture-stable-cid',reopened=crypto.randomUUID();
 state.people[qa.id]={...newBlankPlayer(),cid,generation:2};
 env.db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(reopened),qa.id);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const app=world63OwnerEntry({}),origin='https://fixture-no-bus.invalid',path='/api/world/world63/society';
 const call=(token,body)=>app.fetch(new Request(origin+path,{
  method:body?'POST':'GET',headers:{Cookie:'__Host-xile_session='+token,Origin:origin,
   'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{})}),env);
 const before=()=>({
  head:env.db.prepare('SELECT * FROM society_world').all(),
  bank:env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(qa.id),
  receipts:env.db.prepare('SELECT * FROM society_receipts WHERE actor=?').all(qa.id),
  presence:env.db.prepare('SELECT actor FROM society_presence WHERE actor=?').all(qa.id)
 });
 const untouched=before();
 for(const token of [qa.token,reopened]){
  const baseline=await call(token);
  assert.equal(baseline.status,200);
  const view=await baseline.json();
  assert.equal(view.me.cid,cid);
  assert.equal(view.me.generation,2);
  assert.equal(view.me.busJourney,undefined);
  const result=await call(token,{type:'busRide',op:'board',route:route.key,
   run:route.key+':'+bus.cycle+':0',from:bus.atStop,to:bus.nextStop,generation:2,
   request:'first-bus-preflight'}); // semantic boarding intent only, no coordinates / claimed proof
  assert.equal(result.status,409);assert.equal((await result.json()).error,'未知操作');
  assert.deepEqual(before(),untouched);
 }
});
