import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createTrafficClock,roadVisualStaleMs,roadVisualMaxDriftMs,silverBusAt} from '../site/city2d-traffic-clock.js';
const p0=17000,w0=788889600000;
const dual=(ms,opts={})=>({worldMs:w0+Math.round(ms*1.5),motionMs:p0+ms,paused:false,rate:1.5,
 protocol:'world63-dual-phase-v1',revision:11,...opts});
const stops=[{x:0,y:0,doorY:-35},{x:840,y:0,doorY:-35}];
const round=n=>Math.round(n*1000)/1000;

test('a same-revision response delayed by 500ms cannot create a flat half-second on the same rendered motion sample',()=>{
 const clock=createTrafficClock();
 assert.equal(clock.observe(dual(0),0),true);
 const before=clock.visualPhase(1000);
 assert.equal(before,p0+1000);
 assert.equal(clock.observe(dual(500),1000),true); // sampled 500ms before receipt
 assert.equal(clock.visualPhase(1000),before,'receiving the sample is not a movement step');
 const inheritedProof=[1000,1100,1200,1300,1400,1500].map(t=>clock.phase(t));
 assert.deepEqual(inheritedProof,Array(6).fill(before),'boarding/authority estimate is intentionally unchanged');
 const phaseTrace=[1000,1100,1200,1300,1400,1500].map(t=>clock.visualPhase(t));
 const busTrace=phaseTrace.map(t=>silverBusAt(t,stops).x);
 for(let i=1;i<phaseTrace.length;i++){
  assert.ok(phaseTrace[i]-phaseTrace[i-1]>=84&&phaseTrace[i]-phaseTrace[i-1]<=116,
   JSON.stringify({phaseTrace,busTrace}));
  assert.ok(busTrace[i]>busTrace[i-1]);
 }
 assert.equal(clock.visualPhase(4500),p0+4000,'correction is bounded and converges back to the verified rate');
 console.log(JSON.stringify({inheritedProof,phaseTrace,busTrace:busTrace.map(round)}));
});
test('a faster verified reply does not jump a road body; the bounded visual correction converges',()=>{
 const clock=createTrafficClock();clock.observe(dual(0),500); // initial earlier network latency
 const before=clock.visualPhase(1500);assert.equal(before,p0+1000);
 assert.equal(clock.observe(dual(1450),1500),true); // newest response much faster
 assert.equal(clock.visualPhase(1500),before);
 assert.ok(clock.visualPhase(1600)-before>100&&clock.visualPhase(1600)-before<=116);
 assert.equal(clock.visualPhase(5000),p0+4950);
});
test('signed pause freezes and late or rejected anchors do not affect the valid running sample',()=>{
 const clock=createTrafficClock();clock.observe(dual(0),0);
 clock.observe(dual(500),1000);
 assert.equal(clock.observe(dual(499),1200),false);
 const before=clock.visualPhase(1300);
 assert.equal(clock.observe(dual(1200,{paused:true,rate:0,revision:12}),1300),true);
 assert.ok(clock.visualPhase(1300)>=before);
 assert.equal(clock.visualPhase(8000),clock.visualPhase(1300));
 assert.equal(clock.observe(dual(1350,{revision:11}),9000),false);
 clock.observe(null,0);assert.equal(clock.visualPhase(10000),null);
});

test('only ambient target and smoothing clock change: actual bus prediction, light rule and actor collision stay on the old path',()=>{
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(src,/const ambientTime=world63OwnerPlay\?society\?\.roadVisualTime\(\)/);
 assert.match(src,/flows\(tile,ambientTime,/);
 assert.match(src,/instruction\(node,roadTime\*50/);
 assert.match(src,/busRightOfWay\(localBuses,roadTime,/);
 assert.match(src,/moveAmbientTraffic\(keepRoadClear\(scheduled,solid,ambientTime,localRoadBody,forcedStop,world\)/);
 assert.match(src,/const phase=confirmedPhase\?\?society\?\.trafficTime\(\)/);
});

test('new revision and resume use new samples; stale road visuals stop at the fixed ceiling without changing proof phase',()=>{
 const c=createTrafficClock();c.observe(dual(0),0);
 c.observe(dual(500),1000);
 const visualBefore=c.visualPhase(1300);
 c.observe(dual(1100,{revision:12,paused:true,rate:0}),1300);
 assert.equal(c.visualPhase(1300),visualBefore);
 assert.equal(c.visualPhase(70000),visualBefore);
 c.observe(dual(2000,{revision:13}),70000);
 assert.equal(c.visualPhase(70000),p0+2000);
 assert.equal(c.visualPhase(70100),p0+2100);
 assert.equal(c.visualPhase(200000),p0+2000+roadVisualStaleMs);
 assert.equal(c.phase(200000),p0+2000+130000);
 c.observe(dual(133000,{revision:13}),201000);
 assert.equal(c.visualPhase(201000),p0+133000,'do not blend across a full lapse');
 assert.equal(c.visualPhase(201100),p0+133100);
 c.observe(null,0);assert.equal(c.visualPhase(400000),null);
});
test('same-revision reconciliation cannot retain an offset above the stated bound',()=>{
 const c=createTrafficClock();c.observe(dual(0),0);
 c.observe(dual(3100),1000);
 assert.ok(3100-1000>roadVisualMaxDriftMs);
 assert.equal(c.visualPhase(1000),p0+3100,'far-outside the normal correction range uses the newly verified anchor');
});
