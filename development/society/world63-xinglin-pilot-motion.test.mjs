import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {createXinglinPilotRun} from './world63-xinglin-pilot-motion.mjs';
const world=region(simulate(0));expand(world,0,()=>{});
const cfg={world,worldId:'test-world-1',vehicleId:'test-vehicle-7',startMotionMs:10000};
const C=(elapsed,opts={})=>({protocol:'world63-dual-phase-v1',revision:1,
 motionMs:cfg.startMotionMs+elapsed,worldMs:1700000000000+elapsed*1.5,rate:1.5,paused:false,...opts});
test('one surveyed westbound vehicle approaches, serves each stop once, and clears in order',()=>{
 const s=createXinglinPilotRun(cfg);assert.ok(s);
 const frames=Array.from({length:280},(_,i)=>s.sample(C(i*100)));
 assert.ok(frames.every(Boolean));
 assert.deepEqual([...new Set(frames.map(f=>f.state))],['approaching','at-origin','in-transit','at-destination','leaving']);
 assert.deepEqual([...new Set(frames.filter(f=>f.doors==='north-open').map(f=>f.stop))],['杏林书院','杏林广场']);
 assert.equal(frames[69].doors,'north-open');assert.equal(frames[70].doors,'closed');
 assert.equal(frames[209].stop,null);assert.equal(frames[210].stop,'杏林广场');
 assert.equal(frames[255].doors,'closed');
 assert.ok(frames.every((f,i)=>f.runId===s.run.runId&&f.vehicleId===s.run.vehicleId&&
  (i===0||f.x<=frames[i-1].x)&&(!f.stop||f.speed===0)&&!('platformClear' in f)));
 assert.equal(s.sample(C(-100)),null);assert.equal(s.sample(C(28000)),null);
});
test('clock revision/calendar does not change vehicle or run; legacy clock fails closed',()=>{
 const s=createXinglinPilotRun(cfg),a=s.sample(C(7500)),b=s.sample(C(7500,{rate:50,revision:2,worldMs:9980000}));
 assert.equal(a.runId,b.runId);assert.equal(a.x,b.x);assert.equal(a.seq,b.seq);
 assert.equal(s.sample(C(7500,{rate:0,paused:true})).speed,0);
 assert.equal(s.sample({worldMs:1700000000000,rate:50,paused:false}),null);
});
test('missing corridor is refused, and a new formal epoch or departure has another run key',()=>{
 assert.equal(createXinglinPilotRun({...cfg,world:{at:()=>null}}),null);
 const s=createXinglinPilotRun(cfg);
 for(const change of [{worldId:'other-world'},{startMotionMs:20000},{vehicleId:'test-vehicle-8'}])
   assert.notEqual(createXinglinPilotRun({...cfg,...change}).run.runId,s.run.runId);
});
