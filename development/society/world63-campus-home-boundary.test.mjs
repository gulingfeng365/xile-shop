import assert from 'node:assert/strict';
import test from 'node:test';
import {create,view} from './model.mjs';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {identity,locate,routineScene} from '../../site/city2d-routine.js';
import {schools} from '../../site/city2d-schools.js';
import {createWorldSceneClock} from '../../site/city2d-world-calendar.js';

const midnight=16*3600_000;
const hours=(h,m=0,s=0)=>midnight+(h*3600+m*60+s)*1000;
const p=identity('civic-181'),campus=schools[54],home='road-1057768298:1';
const point=q=>[q.x,q.y,q.room,q.entrance,q.activity];
test('the existing student completes one homeward walk and remains home through twilight and midnight',
 {skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const state=create(midnight),map=()=>expand(region(simulate(0)),0,()=>{});
 // Load the already verified enrollment; this test never awards coursework.
 const book=state.npcs[p.index].students={self:{school:54,mastery:40,diplomas:[]}};
 const previous=JSON.stringify(book),w=map(),replica=map(),crew=view(state,'guest',[p.city]).firms;
 const tile=w.at(campus.i*width,originY(campus.j)),door=tile.stops[campus.id].slice(0,2);
 const presence=(world,t)=>locate(world,p,t,crew);
 const leave=hours(16,5);
 const initial=presence(w,leave);
 assert.deepEqual([initial.x,initial.y],door);
 assert.equal(initial.room,'street');
 assert.equal(initial.entrance,home);

 // Pause midway through the real return path. Traffic motion advancing,
 // or merely spending real time in the page, must not advance a pedestrian.
 const clock=createWorldSceneClock(),t=leave+80_000;
 const snap=(worldMs,motionMs,paused,revision)=>({worldMs,motionMs,paused,
  revision,rate:paused?0:1.5,protocol:'world63-dual-phase-v1'});
 assert.ok(clock.observe(snap(t,12345,true,7),null,1000));
 const stopped=presence(w,clock.worldMs(1000));
 assert.deepEqual(point(presence(w,clock.worldMs(611_000))),point(stopped));
 assert.deepEqual(point(presence(replica,clock.worldMs(611_000))),point(stopped));
 assert.ok(clock.observe(snap(t,654321,false,8),null,611_000));
 assert.deepEqual(point(presence(w,clock.worldMs(611_000))),point(stopped));
 const resumed=presence(w,clock.worldMs(613_000));
 assert.equal(resumed.room,'street');
 assert.ok(Math.hypot(resumed.x-stopped.x,resumed.y-stopped.y)>0);
 assert.ok(Math.hypot(resumed.x-stopped.x,resumed.y-stopped.y)<=96.001);
 let firstHome=null,previousStreet=null;
 for(let ms=leave;ms<=hours(16,12);ms+=250){
  const q=presence(w,ms);
  assert.equal(q.id,p.id);
  if(q.room===home){firstHome??=ms;continue}
  assert.equal(firstHome,null,'no second exit or teleport after arriving home');
  assert.equal(q.room,'street');assert.equal(q.entrance,home);
  if(previousStreet)assert.ok(Math.hypot(q.x-previousStreet.x,q.y-previousStreet.y)<=8.001);
  previousStreet=q;
 }
 assert.ok(firstHome>=hours(16,9,30)&&firstHome<=hours(16,9,50));
 assert.ok(Math.hypot(previousStreet.x-6652147.5,previousStreet.y-9140920)<8.01);
 const doorway=w.at(6652147.5,9140920);
 for(const evening of [hours(16,12),hours(18),hours(20),hours(23,30),hours(24)]){
  const q=presence(w,evening);
  assert.equal(q.room,home);assert.equal(q.activity,'在家休息');
  assert.ok(!routineScene(w,[tile,doorway],'street',crew,evening).some(q=>q.id===p.id));
  assert.ok(!routineScene(w,[tile],campus.id+':1',crew,evening).some(q=>q.id===p.id));
 }
 assert.equal(JSON.stringify(book),previous);
 console.log(JSON.stringify({npc:p.id,leaveSchool:'16:05',arrivedAtHome:new Date(firstHome+28800000).toISOString().slice(11,19),nightScenes:5}));
});
