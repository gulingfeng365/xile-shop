import test from 'node:test';
import assert from 'node:assert/strict';
import {create,view} from '../development/society/model.mjs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {layouts} from '../site/city2d-jobs.js';
import {day,identity,locate,nearbyRoutineReply,routineScene} from '../site/city2d-routine.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const midnight=day-28800000;
const companies=view(create(midnight),'guest').firms;
const map=()=>expand(region(simulate(0)),0,()=>{});
const tiles=w=>layouts[0].map(([i,j])=>w.at(i*width,originY(j)));
const onlyNoInspection=companies.map(f=>f.city===0?{...f,crew:f.crew.map(n=>({...n,plan:{...n.plan,rain:true}}))}:f);
test('existing staff only: opted daytime gates add up to three visible people with no new city candidate list or repeated geometry',()=>{
 const w=map(),actual=tiles(w),stamps=[558,568,896].map(t=>midnight+t*60000),counts=[];
 for(const t of stamps){
  const active=routineScene(w,actual,'street',companies,t),baseline=routineScene(w,actual,'street',onlyNoInspection,t);
  const extra=active.filter(p=>!baseline.some(q=>q.id===p.id));
  counts.push([baseline.length,active.length]);
  assert.ok(extra.length>0&&extra.length<=3);
  assert.equal(new Set(active.map(p=>p.id)).size,active.length);
  assert.deepEqual(active.filter(p=>!extra.includes(p)),baseline);
  for(const p of extra){
   assert.ok(/^civic-\d+$/.test(p.id)&&companies[p.firm].crew[p.slot].id===p.id);
   const q=locate(w,identity(p.id),t,companies,{},true);
   assert.ok(q.speech.frontage&&q.x===p.x&&q.y===p.y);
   assert.equal(pedestrianRoadPlace(w.at(p.x,p.y),p.x,p.y),null);
   assert.ok(!blocker('street',p.x,p.y,w,true));
   assert.ok(!routineScene(w,actual,p.entrance,companies,t).some(q=>q.id===p.id));
   assert.equal(nearbyRoutineReply(w,p,t,companies,{},{room:'street',x:p.x,y:p.y}),'我出来看一下单位门口，一会儿就回去。');
   assert.equal(nearbyRoutineReply(w,p,t,companies,{},{room:'street',x:p.x+300,y:p.y}),null);
  }
 }
 assert.deepEqual(counts,[[21,23],[21,24],[10,13]]);
 // Same map, warm cache, same six blocks and 120 frames. The only extra
 // reads should be the few chosen workers' real front doors and footprints.
 let calls=0;
 const counted={...w,at(...args){calls++;return w.at(...args)}};
 const comparison=[];
 for(const source of [onlyNoInspection,companies])routineScene(counted,actual,'street',source,stamps[1]);
 for(const source of [onlyNoInspection,companies]){
  calls=0;
  for(let i=0;i<120;i++)routineScene(counted,actual,'street',source,stamps[1]+i*16);
  comparison.push(calls)
 }
 assert.ok(comparison[1]>comparison[0]&&comparison[1]-comparison[0]<=120*3*2,JSON.stringify(comparison));
 console.log(JSON.stringify({sceneCounts:counts,hotMapReads:comparison,frames:120}));
});

test('one police employee goes out once, pauses at a surveyed sidewalk, then re-enters the same registered doorway',()=>{
 const w=map(),p=identity('civic-5');
 const start=midnight+554*60000,end=start+8*60000;
 const before=locate(w,p,start-1,companies),after=locate(w,p,end,companies);
 assert.equal(before.room,'district-0-1:1');assert.equal(after.room,before.room);
 let previous,halt=0,moving=0;
 for(let time=start;time<end;time+=125){
  const q=locate(w,p,time,companies);
  assert.equal(q.room,'street');
  assert.equal(q.id,p.id);
  assert.equal(pedestrianRoadPlace(w.at(q.x,q.y),q.x,q.y),null);
  assert.ok(!blocker('street',q.x,q.y,w,true));
  if(previous)assert.ok(Math.hypot(q.x-previous.x,q.y-previous.y)<=4.001);
  if(q.standing)halt++;else moving++;
  previous=q;
 }
 assert.ok(moving>12&&halt>moving);
 assert.ok(Math.hypot(previous.x-after.door[0],previous.y-after.door[1])<=4.001);
 const closed=companies.slice();closed[1]={...companies[1],open:false};
 assert.ok(!locate(w,p,start+60000,closed,{},true)?.speech.frontage);
 const resting=companies.slice();resting[1]={...companies[1],crew:[{...companies[1].crew[0],resting:true},...companies[1].crew.slice(1)]};
 assert.equal(locate(w,p,start+60000,resting),undefined);
});
