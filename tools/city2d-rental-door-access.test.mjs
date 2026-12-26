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
const {civicDestination}=await import('../site/city2d-destination-search.js');
const {findFootPath}=await import('../site/city2d-journey-guide.js');
const world=region(simulate(0));world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});
const lookup=(i,j)=>world.at(i*width,originY(j)),walkable=(u,v)=>!blocker('street',u,v,world,true);
const streetPlace=(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v),options={lookup,walkable,streetPlace,approximate:true};
const rented=home=>civicDestination({...home,kind:'rented-apartment'},options);
const nearby=(tile,point)=>Object.keys(tile.stops).find(id=>Math.hypot(tile.stops[id][0]-point[0],tile.stops[id][1]-point[1])<29);
test('杏花苑现有门点可直接站立，门前被临时遮挡时仍走到正确入口',()=>{
 const home=apartment(0),tile=lookup(home.i,home.j),old=civicDestination(home,options);
 const door=tile.stops[home.id].slice(0,2);
 assert.deepEqual(old.point,door);assert.equal(old.approximate,undefined);
 assert.equal(nearby(tile,old.point),home.id);
 const pose=rented(home);
 assert.equal(pose.id,'road-964293701');assert.equal(pose.name,'杏花旧坊公寓');
 assert.equal(tile.stops[pose.id][3],'进入杏花苑');
 assert.equal(nearby(tile,pose.point),pose.id);
 const path=findFootPath(old.point,pose.point,{width:world.w,passable:walkable,maxNodes:1000});
 assert.ok(path?.length);assert.deepEqual(path.at(-1),pose.point);
 for(const [x,y] of path)assert.ok(walkable(x,y));
 // 保留旧门柱回归。遮挡中心点后，普通检索退至近似点，回家路线须在实际互动半径内。
 const open=(x,y)=>walkable(x,y)&&Math.hypot(x-door[0],y-door[1])>10;
 const limited={...options,walkable:open};
 const approx=civicDestination(home,limited);
 assert.ok(approx.approximate);assert.equal(nearby(tile,approx.point),undefined);
 const safe=civicDestination({...home,kind:'rented-apartment'},limited);
 assert.equal(nearby(tile,safe.point),home.id);assert.ok(open(...safe.point));
 const route=findFootPath(approx.point,safe.point,{width:world.w,passable:open,maxNodes:1000});
 assert.ok(route?.length);assert.deepEqual(route.at(-1),safe.point);
 for(const step of route)assert.ok(open(...step));
});
test('all formal apartment keys reach the correct selectable door without guessing or widening its radius',()=>{
 let blocked=0;
 for(let n=0;n<wards.length;n++){
  const home=apartment(n),tile=lookup(home.i,home.j),road=tile.stops[home.id];
  assert.ok(road,home.id);
  blocked+=Number(!walkable(road[0],road[1]));
  const dest=rented(home);assert.ok(dest,home.id);
  assert.equal(nearby(tile,dest.point),home.id);
  assert.ok(walkable(...dest.point));assert.equal(streetPlace(...dest.point),null);
 }
 assert.equal(wards.length,1890);assert.equal(blocked,0);
});
test('leased-home action forwards the typed target only in formal mode and validates the actual road class',()=>{
 const src=path=>readFileSync(new URL('../site/'+path,import.meta.url),'utf8');
 assert.match(src('city2d-society.js'),/travel\(world63OwnerPlay\?\{\.\.\.home,kind:'rented-apartment'\}:home\)/);
 assert.match(src('city2d.js'),/streetPlace:\(u,v\)=>pedestrianRoadPlace\(world.at\(u,v\),u,v\),approximate:true/);
});
