import assert from 'node:assert/strict';
import test from 'node:test';
import {armBusClockRetry} from '../site/city2d-bus-continuation.js';
test('network retry does not need RAF and runs only once for the same pending bus seat',()=>{
 const ride={waitingClock:true};let live=ride,hidden=false,attempts=0,next=0;
 const jobs=new Map();
 const cfg={current:()=>live,hidden:()=>hidden,retry:()=>attempts++,schedule:(fn,delay)=>{
  assert.equal(delay,1550);jobs.set(++next,fn);return next
 },cancel:id=>jobs.delete(id)};
 const arm=()=>armBusClockRetry(ride,cfg);
 assert.equal(arm(),true);const stale=jobs.get(1);assert.equal(arm(),true);assert.equal(jobs.size,1);
 stale();assert.equal(attempts,0);assert.equal(ride.clockRetry,2);
 jobs.get(2)();assert.equal(attempts,1);assert.equal(ride.clockRetry,null);
 arm();hidden=true;jobs.get(3)();assert.equal(attempts,1);
 assert.equal(arm(),false);hidden=false;
 arm();live={waitingClock:true};jobs.get(4)();assert.equal(attempts,1);
 live=ride;arm();ride.scopeChanged=true;jobs.get(5)();assert.equal(attempts,1);
 ride.scopeChanged=false;arm();live=null;jobs.get(6)();assert.equal(attempts,1);
 assert.equal(arm(),false);
});
