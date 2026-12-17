import test from 'node:test';
import assert from 'node:assert/strict';
import {navigationFrameSlot} from '../site/city2d-journey-guide.js';
test('discarded Android RAF replaced once, stale callbacks cannot move or mark arrival',()=>{
 let i=0,zero=0;const q=new Map(),rendered=[],cancelled=[];
 const frame=navigationFrameSlot({request:fn=>{q.set(++i,fn);return i},cancel:hd=>cancelled.push(hd),
   advance:t=>rendered.push(t),reset:()=>zero++});
 frame.queue();frame.queue();assert.equal(i,1);
 frame.resume();assert.deepEqual(cancelled,[1]);assert.equal(zero,1);
 q.get(1)(99000);frame.queue();assert.equal(i,2);assert.deepEqual(rendered,[]);
 q.get(2)(99001);assert.deepEqual(rendered,[99001]);
 frame.queue();assert.equal(i,3);
});
