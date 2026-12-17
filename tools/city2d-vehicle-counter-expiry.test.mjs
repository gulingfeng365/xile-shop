import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {rentalTimeText,vehicleCounterTime} from '../site/city2d-world-calendar.js';

const base=1802479753000,end=base+1500;
const owner={city:0,model:1,plate:'杏·12345',purchased:base-1};
const scope={official:true};
const snap=worldMs=>({now:base,trafficClock:{worldMs,paused:false,rate:1.5,
 protocol:'world63-dual-phase-v1',motionMs:400000,revision:7}});
test('rental text and the counter allow the same date boundary after official refresh',()=>{
 const car={...owner,rentedUntil:end};
 assert.match(rentalTimeText(end,snap(end-1),scope),/不足 1 分钟/);
 assert.equal(vehicleCounterTime(car,snap(end-1),scope).mayLocate,true);
 assert.match(rentalTimeText(end,snap(end),scope),/租期结束/);
 assert.equal(vehicleCounterTime(car,snap(end),scope).mayLocate,false);
 assert.equal(vehicleCounterTime(car,snap(end-1),{...scope,offline:true}).mayLocate,false);
 assert.equal(vehicleCounterTime(car,{now:base},scope).known,false);
});
test('owned insurance and paused/legacy world time do not use display date or traffic phase',()=>{
 const car={...owner,insuredUntil:end};
 assert.equal(vehicleCounterTime(car,snap(end-1),scope).insuranceDays,1);
 assert.equal(vehicleCounterTime(car,snap(end),scope).expired,true);
 assert.equal(vehicleCounterTime(car,{now:end},{official:false}).insuranceDays,0);
 const pause=snap(end-1);
 Object.assign(pause.trafficClock,{paused:true,rate:0,motionMs:end+5000000});
 pause.calendar={displayInstantMs:end+600000000};
 assert.equal(vehicleCounterTime(car,pause,scope).mayLocate,true);
});
test('actual counter calls the refreshed title test at render and before opening the map',()=>{
 const source=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
 assert.match(source,/timing=vehicleCounterTime\(car,data,options\)/);
 assert.match(source,/!vehicleCounterTime\(current,data,\{\.\.\.options,offline:navigator.onLine===false\}\).mayLocate/);
 assert.match(source,/\},!timing.mayLocate\);/);
});
