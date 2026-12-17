import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {traceRuralRoadToCity} from './rural-road-to-city.mjs';

test('all villages in the current seed resolve a continuous local road or explicitly need a ferry',()=>{
 const seed=new URL('../../../design/world/settlements.json',import.meta.url);
 const villages=JSON.parse(readFileSync(seed,'utf8')).filter(s=>s.kind==='village');
 const cities=new Set(villages.map(s=>s.cityId));
 const outcomes={road:0,'ferry-required':0};
 const context={clock:{worldMs:50000,rate:0,paused:true,revision:1},eventId:'seed-road-coverage'};
 assert.equal(cities.size,63);
 assert.equal(villages.length,12000);
 for(const village of villages){
  const q=traceRuralRoadToCity(village.id,village.cityId,context);
  const reason=q.reason??'road';
  assert(Object.hasOwn(outcomes,reason),village.id+' '+reason);
  outcomes[reason]++;
  assert.equal(q.productionApproved,false);
  for(const field of ['marketDoor','carrier','delivery','price'])assert.equal(q[field],null);
  if(q.reason){
   assert.deepEqual(q.segments,[]);
   assert.equal(q.roadDistanceKm,null);
   continue;
  }
  let from=village.id,distance=0;
  for(const segment of q.segments){
   assert.equal(segment.from,from);
   assert.notEqual(segment.mode,'渡轮');
   from=segment.to;
   distance+=segment.distanceKm;
  }
  assert.equal(from,village.cityId+'/main/0001');
  assert.equal(Number(distance.toFixed(6)),q.roadDistanceKm);
 }
 assert.deepEqual(outcomes,{road:11999,'ferry-required':1});
});
