import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {apartment,wards}=await import('../site/city2d-atlas.js');
const {coreX,coreY}=await import('../site/city2d-grid.js');
const {blocker,streetStops}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {civicDestination,destinationAccess}=await import('../site/city2d-destination-search.js');
const {historicalLamp}=await import('./city2d-apartment-lamp-fixture.mjs');
const {findFootPath}=await import('../site/city2d-journey-guide.js');
const world=region(simulate(0));world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});
const lookup=(i,j)=>world.at(i*width,originY(j)),walkable=(u,v)=>!blocker('street',u,v,world,true);
const streetPlace=(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v),options={lookup,walkable,streetPlace,approximate:true};
const rented=home=>civicDestination({...home,kind:'rented-apartment'},options);
const nearby=(tile,point)=>Object.keys(tile.stops).find(id=>Math.hypot(tile.stops[id][0]-point[0],tile.stops[id][1]-point[1])<29);
test('unit zero reaches the physical 杏花苑 door despite its pole; parent location lookup unchanged',()=>{
 const sample=historicalLamp(world,0),{home,tile,door,map,walkable}=sample;
 const parent=civicDestination(home,options);
 assert.deepEqual(parent.point,door.slice(0,2));
 assert.equal(nearby(tile,parent.point),home.id);
 assert.equal(blocker('street',door[0],door[1],map,true),'metal');
 const nearbyGround=(t,u,v)=>map.at(u,v)===t&&!sample.streetPlace(u,v);
 const general=civicDestination(home,{...sample,approximate:true,nearbyGround});
 assert.ok(general?.approximate);assert.ok(walkable(...general.point));
 assert.equal(general.id,home.id);
 // The original approximate area search chose the first 48-unit ring.
 // It must not be used to claim arrival at a rented door.
 const old=destinationAccess(door,walkable,{approximate:true});
 assert.deepEqual(old.point,[door[0]+48,door[1]]);assert.ok(old.approximate);
 assert.equal(nearby(tile,old.point),undefined);
 const pose=civicDestination({...home,kind:'rented-apartment'},sample);
 assert.equal(pose.id,'road-964293701');assert.equal(pose.name,'杏花旧坊公寓');
 assert.equal(tile.stops[pose.id][3],'进入杏花苑');
 assert.equal(nearby(tile,pose.point),pose.id);
 const path=findFootPath(old.point,pose.point,{width:world.w,passable:walkable,maxNodes:1000});
 assert.ok(path?.length);assert.deepEqual(path.at(-1),pose.point);
 for(const [x,y] of path)assert.ok(walkable(x,y));
});
test('all formal apartment keys reach the correct selectable door without guessing or widening its radius',()=>{
 let formerlyApproximate=0;
 for(let n=0;n<wards.length;n++){
  const home=apartment(n),tile=lookup(home.i,home.j),road=tile.stops[home.id];
  assert.ok(road,home.id);
  // All 1,890 current doors must remain clear of the old pole defect.
  assert.ok(walkable(road[0],road[1]),home.id);
  const old=historicalLamp(world,n);
  if(old){
   assert.equal(blocker('street',road[0],road[1],old.map,true),'metal',home.id);
   formerlyApproximate+=Number(!old.walkable(road[0],road[1]));
   const adjusted=civicDestination({...home,kind:'rented-apartment'},old);
   assert.ok(adjusted,home.id);
   assert.equal(nearby(old.tile,adjusted.point),home.id);
   assert.ok(old.walkable(...adjusted.point));assert.equal(old.streetPlace(...adjusted.point),null);
  }
  const dest=rented(home);assert.ok(dest,home.id);
  assert.equal(nearby(tile,dest.point),home.id);
  assert.ok(walkable(...dest.point));assert.equal(streetPlace(...dest.point),null);
 }
 assert.equal(wards.length,1890);assert.equal(formerlyApproximate,348);
});
test('leased-home action forwards the typed target only in formal mode and validates the actual road class',()=>{
 const src=path=>readFileSync(new URL('../site/'+path,import.meta.url),'utf8');
 assert.match(src('city2d-society.js'),/travel\(world63OwnerPlay\?\{\.\.\.home,kind:'rented-apartment'\}:home\)/);
 assert.match(src('city2d.js'),/streetPlace:\(u,v\)=>pedestrianRoadPlace\(world.at\(u,v\),u,v\),approximate:true/);
});
