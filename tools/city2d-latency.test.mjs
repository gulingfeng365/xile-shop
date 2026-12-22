import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrafficClock} from '../site/city2d-traffic-clock.js';
const packet=motionMs=>({revision:1,protocol:'world63-dual-phase-v1',motionMs,worldMs:motionMs*1.5,rate:1.5,paused:false});
for(const [name,start,received,expected] of [
 ['tracked response',1000,1520,11540],
 ['no measurement',null,1520,11520],
 ['large skew',1450,1520,11520],
 ['excess latency',1000,2700,12700]
])test(name,()=>{
 const c=createTrafficClock();
 assert.ok(c.observe(packet(10000),0));
 assert.ok(c.observe(packet(11000),received,start));
 assert.equal(c.phase(received+20),expected);
});
