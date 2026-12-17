import test from 'node:test';
import assert from 'node:assert/strict';
import {planSilverTrip,publicTripModes} from '../site/city2d-traffic-clock.js';
const stops=[{x:100,y:200},{x:940,y:200}];
const start={x:40,y:300},finish={x:1050,y:290};
test('plans boarding at the right origin and a real last mile, without inventing a price or seat',()=>{
 assert.deepEqual(planSilverTrip({from:start,destination:finish,stops,modes:new Set(['公交'])}),{kind:'bus',from:'银杏路',to:'大学路'});
 assert.deepEqual(planSilverTrip({from:finish,destination:start,stops,modes:new Set(publicTripModes)}),{kind:'bus',from:'大学路',to:'银杏路'});
});
test('an excluded bus or unsupported taxi/rail modes can only produce a bounded walking route or no route',()=>{
 for(const modes of [new Set(),new Set(['出租车','高铁','有轨电车','大巴'])]){
  assert.deepEqual(planSilverTrip({from:start,destination:finish,stops,modes}),{kind:'walk'});
  assert.deepEqual(planSilverTrip({from:start,destination:{x:9500,y:600},stops,modes}),{kind:'unavailable'});
 }
});
test('does not plan a trip to a fake stop or require unnecessary bus detour',()=>{
 assert.deepEqual(planSilverTrip({from:start,destination:{x:80,y:400},stops,modes:new Set(['公交'])}),{kind:'walk'});
 assert.deepEqual(planSilverTrip({from:start,destination:{x:9000,y:800},stops,modes:new Set(['公交'])}),{kind:'unavailable'});
});
