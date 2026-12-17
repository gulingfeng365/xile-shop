// CITY_NATIONAL=1 node --test tools/city2d-mingqu-campus-blocked-duty.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {create,view} from '../development/society/model.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {identity,locate,routinePhase,second,day,routineScene} from '../site/city2d-routine.js';

test('a temporary obstacle at the verified campus door invalidates room entry even with a warm route cache',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const m=expand(region(simulate(0)),0,()=>{}),firms=view(create(0),'audit').firms;
 const actor=identity('civic-269'),clock=k=>Math.round((k-routinePhase(actor,0).time+1728)*second);
 const read=(k,offset=0)=>locate(m,actor,clock(k)+offset,firms,{},true);
 const home=read(1200),walking=read(62.999),work=read(63.1);
 assert.equal(home.room,'road-1094352278:1');
 assert.equal(work.room,'district-4-5:1');
 assert.equal(walking.speech.actuallyWalking,true);
 assert.ok(Math.hypot(walking.x-work.door[0],walking.y-work.door[1])<.08);
 const tile=m.at(...work.door),slot=tile.lots.find(l=>l.plotId==='district-4-5');
 assert.deepEqual(tile.stops[slot.plotId].slice(0,2),work.door);
 assert.equal(blocker('street',...work.door,m,true),undefined);
 const obstacle=[work.door[0]-tile.x-6,work.door[1]-tile.y-6,12,12];
 tile.boxes.push(obstacle);
 assert.ok(blocker('street',...work.door,m,true));
 for(const k of [0.1,30,62.999,63.1,260,647.9,648.1,720,1200]){
  const q=read(k);
  assert.equal(q.room,home.room);assert.deepEqual(q.door,home.door);
  assert.equal(q.commuting,false);assert.equal(q.speech.actuallyWalking,false);
  assert.equal(q.speech.workplace,false);
 }
 assert.equal(routinePhase(actor,clock(260)).index,1,'no change of the underlying work schedule');
 assert.ok(!routineScene(m,[tile],work.room,firms,clock(260),{},0).some(q=>q.id===actor.id));
 assert.equal(read(63.1).activity,'校门受阻，留在家中');
 tile.boxes.splice(tile.boxes.indexOf(obstacle),1);
 assert.equal(read(62.999,day).speech.actuallyWalking,true);
 assert.equal(read(63.1,day).room,work.room);
 assert.deepEqual(read(63.1,day).door,work.door);
});
