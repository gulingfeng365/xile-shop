import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrafficClock} from '../site/city2d-traffic-clock.js';
test('reload uses authority, not page-local elapsed; paused street freezes in both pages',()=>{
 const a=createTrafficClock(),b=createTrafficClock(),value={worldMs:788889600000,paused:true};
 assert.equal(a.phase(150),null);
 a.observe(value,250);b.observe(value,7);
 assert.equal(a.phase(1250),value.worldMs/50);
 assert.equal(a.phase(1250),b.phase(7007));
});
test('fresh running sample changes new entry phase and interpolates only after receipt',()=>{
 const a=createTrafficClock(),b=createTrafficClock();
 a.observe({worldMs:1000000,paused:false},250);
 b.observe({worldMs:1050000,paused:false},10);
 assert.equal(a.phase(250),20000);
 assert.equal(b.phase(10),21000);
 assert.equal(a.phase(750),20500);
 assert.equal(b.phase(8),21000);
 a.observe({worldMs:1050000,paused:true},1300);
 assert.equal(a.phase(9999),21000);
 a.observe({worldMs:0,paused:'yes'},2000);
 assert.equal(a.phase(9999),null);
});
test('large running clock deltas blend instead of snapping the visual phase',()=>{
 const clock=createTrafficClock();
 clock.observe({worldMs:1000000,paused:false,rate:50,revision:1,epoch:1},0);
 const before=clock.visualPhase(100);
 clock.observe({worldMs:1000000+200000,paused:false,rate:50,revision:1,epoch:1},100);
 const after=clock.visualPhase(100);
 assert.ok(Math.abs(after-before)<200000/50,'visual phase must not hard-snap a large delta');
});
