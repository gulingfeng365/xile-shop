import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrafficClock,departureIssue} from '../site/city2d-traffic-clock.js';
import {createWorldSceneClock,readPublicClock} from '../site/city2d-world-calendar.js';
import {confirmedBusResumePhase} from '../site/city2d-bus-continuation.js';
const base=80_000_000,p0=base/50;
const dual=(rate,worldMs,motionMs,revision)=>({rate,paused:rate===0,worldMs,motionMs,revision,protocol:'world63-dual-phase-v1'});
test('legacy 50→ signed 1.5 is continuous in physical phase and calendar follows actual new rate',()=>{
 const traffic=createTrafficClock(),scene=createWorldSceneClock();
 const legacy={worldMs:base,paused:false};
 assert.equal(traffic.observe(legacy,0),true);assert.equal(scene.observe(legacy,null,0),true);
 assert.equal(traffic.phase(1000),p0+1000);
 const before=scene.preciseHour(1000),q=dual(1.5,base+50000,p0+1000,2);
 assert.equal(traffic.observe(q,1000),true);assert.equal(scene.observe(q,null,1000),true);
 assert.equal(traffic.phase(1000),p0+1000);assert.equal(scene.preciseHour(1000),before);
 assert.equal(scene.worldMs(2000),q.worldMs+1500);assert.equal(traffic.phase(2000),q.motionMs+1000);
 const p=dual(0,q.worldMs+1500,q.motionMs+1000,3);
 assert.ok(traffic.observe(p,2000)&&scene.observe(p,null,2000));
 assert.equal(traffic.phase(50000),p.motionMs);assert.equal(scene.worldMs(50000),p.worldMs);
 assert.equal(confirmedBusResumePhase({before:q.motionMs,wallBefore:1000,sample:p,wallAfter:2000}),p.motionMs);
});
test('unpublished 1.5, regressed world/motion sample and protocol downgrade cannot determine physical state',()=>{
 const traffic=createTrafficClock(),scene=createWorldSceneClock(),q=dual(1.5,base,p0,5);
 const incomplete={worldMs:base,rate:1.5,paused:false};
 assert.equal(readPublicClock(incomplete),null);assert.equal(traffic.observe(incomplete,0),false);
 assert.equal(scene.observe(incomplete,null,0),false);
 assert.match(departureIssue(200,{me:{},paused:false,trafficClock:incomplete}),/异常/);
 assert.ok(traffic.observe(q,10)&&scene.observe(q,null,10));
 for(const old of [dual(1.5,base-1,p0+1,5),dual(1.5,base+1,p0-1,5),dual(1.5,base+1,p0+1,4),{worldMs:base+50,paused:false}]){
  assert.equal(traffic.observe(old,11),false);assert.equal(scene.observe(old,null,11),false)
 }
 assert.equal(scene.worldMs(12),base+3);assert.equal(traffic.phase(12),p0+2);
});
