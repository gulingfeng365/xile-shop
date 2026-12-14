import assert from 'node:assert/strict';
import test from 'node:test';
import {summarizeCoordination} from './metrics.mjs';
const active={id:'root',mode:'active'};
const x={start:0,end:100,capacity:3,startingWorkers:[active,{id:'lead',mode:'waiting'}],
 events:[{eventId:'1',at:25,id:'child',type:'worker-active'},
  {eventId:'2',at:50,id:'lead',type:'worker-left'},
  {eventId:'3',at:75,id:'lead',type:'resume-succeeded'},
  {eventId:'4',at:90,id:'child',type:'task-accepted'}]};
test('peak is capacity, but time-weighted useful work is not full occupancy',()=>{
 const r=summarizeCoordination({...x,completeTimeline:true});
 assert.equal(r.peakObservedOccupied,3);assert.equal(r.averageOccupied,2.25);
 assert.equal(r.averageEffective,1.75);assert.equal(r.effectiveUtilization,175/300);assert.equal(r.waitingAgentMs,50);
});
test('snapshot evidence does not invent cycle averages or scoring',()=>{
 const r=summarizeCoordination(x);assert.equal(r.peakObservedOccupied,3);assert.equal(r.averageEffective,null);
 assert.equal(r.formalEWU,null);assert.deepEqual(r.resume,{successful:1,failed:0,rate:1});
 assert.throws(()=>summarizeCoordination({...x,events:[...x.events,x.events[0]]}),/replayed/);
});
