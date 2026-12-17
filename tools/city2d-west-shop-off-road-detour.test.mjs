import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {findFootPath}=await import('../site/city2d-journey-guide.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {parkingBays,pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {metresFor}=await import('../site/city2d-grid.js');

test('盐浦渔家盐铺 west door has a bounded off-carriageway detour around the existing lot',()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 const id='road-277338719',old=[4844915,2396840],tile=world.at(...old),door=tile.stops[id].slice(0,2);
 assert.equal(world.venues.get(id).frontage.side,'west');
 assert.deepEqual(door,[4844759,2396748]);
 const bays=parkingBays(tile);
 function passable(x,y){
  return world.at(x,y)===tile&&!blocker('street',x,y,world,true)&&
   pedestrianRoadPlace(tile,x,y)!=='road'&&
   !bays.some(b=>Math.abs(x-tile.x-b.x)<b.length/2+24&&Math.abs(y-tile.y-b.y)<22)
 }
 function clear(x,y,u,v){
  const steps=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)));
  for(let n=0;n<=steps;n++)if(!passable(x+(u-x)*n/steps,y+(v-y)*n/steps))return false;
  return true
 }
 const choose=cell=>findFootPath(old,door,{width:world.w,cell,maxNodes:18000,passable,edgePassable:clear});
 assert.ok(passable(...old)&&passable(...door));
 assert.equal(choose(10).length,0,'a coarse grid is too wide for this strict bounded detour');
 const path=choose(6);
 assert.ok(path.length>10);
 let last=old,distance=0,roadSamples=0,zebraSamples=0;
 const walk=[old,...path,door];
 for(const next of walk.slice(1)){
  assert.ok(clear(...last,...next),'exposure or collision on a continuous step');
  const [x,y]=last,[u,v]=next,d=Math.hypot(u-x,v-y);
  for(let j=0,n=Math.max(1,Math.ceil(d));j<=n;j++){
   const place=pedestrianRoadPlace(tile,x+(u-x)*j/n,y+(v-y)*j/n);
   if(place==='road')roadSamples++;
   if(place==='zebra')zebraSamples++
  }
  distance+=d;last=next;
 }
 assert.deepEqual(last,door);
 assert.equal(roadSamples,0);assert.equal(zebraSamples,0);
 assert.ok(metresFor(distance)<30,'bounded local walk, not a trip through another block');
 assert.deepEqual(tile.stops[id].slice(0,2),door);
 assert.equal(world.venues.get(id).plotId+':1',id+':1');
 console.log(JSON.stringify({id,pathPoints:path.length,metres:+metresFor(distance).toFixed(2),roadSamples,zebraSamples}));
});
