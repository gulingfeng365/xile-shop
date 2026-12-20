import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {passers,visitorAt}=await import('../site/city2d-footfall.js');
const {delayAt,second}=await import('../site/city2d-routine.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {blocker}=await import('../site/city2d-geometry.js');
test('city hall visitors wait and walk on both pavements through a full day',()=>{
 const map=expand(region(simulate(0)),0,()=>{}),tile=map.at(7894120,8350068);
 const ids=new Set(),moving=new Set();
 let conflicts=0,count=0;
 for(let t=0;t<1728;t++){
  const crowd=[];
  passers(tile,t*second,{},delayAt,crowd);
  for(const p of crowd){
   count++;ids.add(p.id);
   if(p.step)moving.add(p.id);
   if(pedestrianRoadPlace(tile,p.x,p.y)==='road')conflicts++;
   assert.ok(!blocker('street',p.x,p.y,map,true),p.id);
   if(t%97===0)assert.deepEqual(visitorAt(tile,p,t*second,undefined,0),p);
  }
 }
 console.log({count,conflicts,visitors:ids.size,walking:moving.size});
 assert.equal(conflicts,0);
 for(const n of [17,19,20])assert.ok(moving.has('walk-0-9397-11597-'+n));
 assert.ok(ids.size>=20&&moving.size>10);
});
