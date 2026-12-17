import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {address}=await import('../site/city2d-jobs.js');
const {stations}=await import('../site/city2d-corridors.js');
const {passers,visitorAt}=await import('../site/city2d-footfall.js');
const {delayAt,second}=await import('../site/city2d-routine.js');
const {blocker}=await import('../site/city2d-geometry.js');

test('National locations keep the same actors on distinct walk lanes throughout actual crowd schedules',()=>{
 const city=()=>expand(region(simulate(0)),0,()=>{});
 const world=city(),reopened=city();
 const venues=[1,6,12,17,20,22,37,49,62].map(c=>address(c,8));
 const fixtures=[...venues,...stations.slice(0,2)];
 let total=0, moving=0, min=Infinity;
 for(const {i,j,name} of fixtures){
  const tile=world.at(i*width,originY(j)),again=reopened.at(i*width,originY(j));
  const ids=new Set(),arrivals=new Set();
  for(let t=0;t<1728;t++){
   const clock=t*second,crowd=[],reload=[];
   passers(tile,clock,{},delayAt,crowd);
   if(t%41===0){passers(again,clock,{},delayAt,reload);assert.deepEqual(crowd,reload);}
   for(const [k,p] of crowd.entries()){
    total++;ids.add(p.id);
    if(p.step){moving++;arrivals.add(p.id);}
    assert.ok(!blocker('street',p.x,p.y,world,true),p.id+' '+name);
    if(t%67===0)assert.deepEqual(visitorAt(tile,p,clock,undefined,0),p);
    for(let v=0;v<k;v++)min=Math.min(min,Math.hypot(p.x-crowd[v].x,p.y-crowd[v].y));
   }
  }
  assert.ok(ids.size>=20&&arrivals.size>10,name+' visible, moving crowd');
 }
 console.log('National visit samples',total,'moving',moving,'closest',min.toFixed(2));
 assert.ok(min>10);
});
