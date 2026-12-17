import test from 'node:test';
import assert from 'node:assert/strict';
import * as space from '../../world/space.mjs';
import {traceRuralRoadToCity} from './rural-road-to-city.mjs';
const c={eventId:'rural-road-test',clock:{worldMs:50000,rate:0,paused:true,revision:1}};
const origin='YD-XL-XLC/village/0004';
const trace=(a=origin,b='YD-XL-02')=>traceRuralRoadToCity(a,b,c);
function checkGeometry(p){
 let at=p.settlementId,distance=0;
 const loc=id=>{const q=space.getSettlementSpace(id,c);return [q.eastKm,q.southKm]};
 for(const step of p.segments){
  assert.equal(step.from,at);
  const {route}=space.getRoute(step.routeId,c);
  const endpointPair=[route.path[0],route.path.at(-1)];
  const start=loc(step.from),end=loc(step.to);
  if(start[0]!==endpointPair[0][0]||start[1]!==endpointPair[0][1])endpointPair.reverse();
  assert.deepEqual([start,end],endpointPair);
  assert.equal(step.mode,route.mode);
  assert.equal(step.distanceKm,route.km);
  distance+=step.distanceKm;at=step.to;
 }
 assert.equal(at,p.targetSettlementId);
 assert.equal(p.roadDistanceKm,Number(distance.toFixed(6)));
}
test('source landscape and actual feeder endpoints reach a different city through its real last trunk leg',()=>{
 const p=trace();
 assert.equal(p.roadDistanceKm,84.380033);
 assert.equal(p.targetSettlementId,'YD-XL-02/main/0001');
 assert.deepEqual([p.districtCrop,p.terrainCrop],['玉米','水田']);
 assert.deepEqual(p.segments.map(x=>x.routeId),[
  'F/YD-XL-XLC/village/0004','F/YD-XL-XLC/town/0006','F/YD-XL-XLC/town/0012',
  'F/YD-XL-XLC/town/0013','F/YD-XL-XLC/satellite/0001','T0087']);
 checkGeometry(p);
 assert.equal(p.worldMs,c.clock.worldMs);
 assert.equal(p.eventId,c.eventId);
 for(const k of ['marketDoor','carrier','delivery','price'])assert.equal(p[k],null);
 assert.equal(p.productionApproved,false);
 assert.deepEqual(trace(),p);
});
test('a smaller service hub uses its registered ordinary road as the missing link, not an invented transfer',()=>{
 const p=trace('YD-HT-01/village/0017','YD-XL-XLC');
 assert.equal(p.roadDistanceKm,397.855024);
 assert.equal(p.segments.find(x=>x.mode==='普通公路').routeId,'T0307');
 assert.equal(p.terrainCrop,null);
 checkGeometry(p);
});
test('ferry, unknown city and unknown rural origin cannot return a full road route',()=>{
 for(const [from,to,reason] of [
  ['YD-YJ-05/village/0036','YD-YJ-01','ferry-required'],
  [origin,'unknown','unknown-target-city'],
  ['unknown','YD-XL-XLC','unresolved-origin']
 ]){
  const p=trace(from,to);
  assert.equal(p.reason,reason);
  assert.equal(p.roadDistanceKm,null);
  assert.deepEqual(p.segments,[]);
 }
});
