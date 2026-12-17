// CITY_NATIONAL=1 node --test development/society/world63-residency-employment-contract.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import worker from './worker.mjs';
import {existingWorld63} from './world63-boundary.mjs';
import {readState} from './storage.mjs';
import {create,advance} from './model.mjs';
import {world63LifeSnapshot,world63LifeUnchanged} from './world63-life-policy.mjs';
import {apartment} from '../../site/city2d-atlas.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {territories} from '../../site/city2d-territories.js';
import {cityNames} from '../../site/city2d-cities.js';
import {region,simulate,originY,width} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';

test('authenticated player may choose a lease in another city without moving the employer or any NPC',async()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox(),a=await guest(env.db),b=await guest(env.db);
 env.SOCIETY='enabled';
 env.WORLD63_DUAL_PHASE='cutover-v1';
 let now=0,paused=false,revision=1;
 env.WORLD_CLOCK.fetch=()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:now,motionMs:Math.floor(now*2/3),rate:paused?0:1.5,paused,revision});
 const origin='https://xn--fjqs1p.shop';
 const call=async(actor,command=null)=>{
  const response=await worker.fetch(new Request(origin+'/api/world/society',{method:command?'POST':'GET',
   headers:{origin,...(actor?{cookie:'__Host-xile_session='+actor.token}:{}),'content-type':'application/json'},
   ...(command?{body:JSON.stringify(command)}:{})}),env);
  return {status:response.status,data:await response.json()};
 };
 const hire={type:'apply',firm:6,role:0,request:'fixture-hire'};
 const first={type:'lease',unit:0,request:'fixture-lease-first'};
 const second={type:'lease',unit:30,request:'fixture-lease-second'};
 try{
  assert.equal((await call(a,hire)).status,200); // isolated established player and existing sector role
  assert.equal((await call(b,{type:'stride',run:false,request:'fixture-other-role'})).status,200);
  env[existingWorld63]=true; // equivalent trusted marker, never from HTTP input
  const map=expand(region(simulate(0)),0,()=>{});
  const home1=apartment(first.unit),home2=apartment(second.unit);
  assert.notEqual(home1.city,home2.city);
  const codes=[home1,home2].map(h=>territories.find(t=>t.tier==='city'&&t.name===cityNames[h.city])?.id);
  assert.deepEqual(codes,['YD-XL-XLC','YD-XL-02']);
  for(const h of [home1,home2]){
   const tile=map.at(h.i*width,originY(h.j));
   assert.equal(tile.lots.find(q=>q.plotId===h.id).use,'residential');
   assert.ok(tile.stops[h.id]);
  }
  assert.equal((await call(null,second)).status,401);
  paused=true;revision++;
  assert.equal((await call(a,second)).status,409,'world pause refuses an address change');
  assert.equal(env.db.prepare('SELECT COUNT(*) AS n FROM society_receipts WHERE actor=? AND request_id=?').get(a.id,second.request).n,0);
  paused=false;revision++;
  const signed=await call(a,second);
  assert.equal(signed.status,200);assert.equal(signed.data.account.deposit,1940);
  assert.equal(signed.data.me.lease.unit,30);assert.equal(signed.data.me.lease.city,1);
  assert.equal(signed.data.me.firm,6);assert.equal(signed.data.me.role,0);
  assert.equal(signed.data.firms[6].city,0);
  const replay=await call(a,second);
  assert.equal(replay.data.replay,true);assert.equal(replay.data.account.deposit,1940);
  assert.equal((await call(b,second)).status,409,'an occupied unit is refused for a different actor');
  assert.equal((await call(a,first)).status,409,'a concurrent valid lease cannot be replaced');
  const {state}=await readState(env.XILE_DB);
  assert.equal(state.people[a.id].lease.unit,30);assert.equal(state.people[a.id].firm,6);
  assert.equal(state.people[b.id].lease,undefined);
  assert.equal(state.firms[6].staff.filter(id=>id===a.id).length,1);
  assert.equal(state.npcs.filter(n=>n?.lease!=null).length,0);
  assert.equal(env.db.prepare('SELECT COUNT(*) AS n FROM society_receipts WHERE actor=? AND request_id=?').get(a.id,second.request).n,1);
  now=shiftMs;
  const unrelated=await call(a,{type:'stride',run:false,request:'fixture-unrelated-tick'});
  assert.equal(unrelated.status,409);
  assert.match(unrelated.data.error,/死亡、移除或替换/);
  assert.equal(env.db.prepare('SELECT COUNT(*) AS n FROM society_receipts WHERE actor=? AND request_id=?').get(a.id,'fixture-unrelated-tick').n,0);
  const blocked=await readState(env.XILE_DB);
  assert.equal(blocked.state.tick,0);
  assert.equal(blocked.state.people[a.id].lease.unit,30);
 }finally{env.db.close()}
});

test('fresh-world first-tick employer growth is independent of any lease and triggers the current life gate',()=>{
 const s=create(0),before=world63LifeSnapshot(s);
 const firmsBefore=s.firms.length,peopleBefore=Object.keys(s.people).length,civicBefore=s.npcs.length;
 advance(s,shiftMs);
 assert.equal(Object.keys(s.people).length,peopleBefore);
 assert.ok(s.firms.length>firmsBefore);
 assert.equal(s.npcs.length-civicBefore,5*(s.firms.length-firmsBefore));
 assert.deepEqual(world63LifeSnapshot(s).npc.slice(0,civicBefore),before.npc);
 assert.equal(world63LifeUnchanged(before,s),false);
 console.log('fixture first tick:',s.firms.length-firmsBefore,'new firms,',s.npcs.length-civicBefore,'additional worker rows, no lease');
});
