import assert from 'node:assert/strict';
import {test} from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {railways,stations} from '../site/city2d-corridors.js';
import {tramPlatformAnchor,tramLegsHavePlatforms} from '../site/city2d-transit.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));expand(world,0,()=>{});
const coord=q=>world.at(q.i*width,originY(q.j));
const lookup=name=>{
 const station=stations.find(q=>q.name===name);
 return station&&tramPlatformAnchor(station,coord(station));
};
test('tram endpoints use their mapped named platforms, not bus stop coordinates',()=>{
 const line=railways[0],legs=line.path.slice(1).map((to,i)=>({from:line.path[i],to,line}));
 assert.equal(line.mode,'有轨电车');
 assert.ok(tramLegsHavePlatforms(legs,lookup));
 for(const {to} of legs){
  const station=stations.find(q=>q.name===to),tile=coord(station),point=lookup(to);
  assert.deepEqual([point.x,point.y],tile.stops[point.id].slice(0,2));
  const bus=tile.stops['stop'+tile.key];
  if(bus)assert.notDeepEqual([point.x,point.y],bus.slice(0,2));
  assert.ok(!blocker('street',point.x,point.y,world,true),to);
  assert.equal(tramPlatformAnchor({...station,name:'伪站'},tile),null);
 }
 const bad=[{...legs[0],to:'虚构站'}];
 assert.equal(tramLegsHavePlatforms(bad,lookup),false);
 assert.equal(tramLegsHavePlatforms([{...bad[0],line:{mode:'高铁'}}],lookup),true);
});
