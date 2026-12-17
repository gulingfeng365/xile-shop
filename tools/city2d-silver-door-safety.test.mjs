import {test} from 'node:test';
import assert from 'node:assert/strict';
import {silverBusAt,sameSilverDoor,silverCurbLanding} from '../site/city2d-traffic-clock.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {stops} from '../site/city2d-transit.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';

test('a new service cycle, another stop, stale door or moving bus cannot be used',()=>{
 const pts=[{x:100,y:260,doorY:210},{x:1000,y:260,doorY:210}];
 const a=silverBusAt(0,pts),b=silverBusAt(22999,pts),c=silverBusAt(46000,pts);
 assert.equal(sameSilverDoor(a,silverBusAt(7000,pts),'银杏路'),true);
 assert.equal(sameSilverDoor(a,c,'银杏路'),false);
 assert.equal(sameSilverDoor(a,a,'大学路'),false);
 assert.equal(sameSilverDoor(b,a,'银杏路'),false);
 assert.equal(sameSilverDoor(a,{...a,doorX:a.doorX+1},'银杏路'),false);
});
test('both configured Silver stopping places admit real curb landing; occupied landing does not move shared service',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const platforms=['银杏路','大学路'].map(name=>{
  const s=stops.get(name),tile=world.at(s.i*width,originY(s.j));
  const [x,doorY]=tile.key?tile.stops['stop'+tile.key]:streetStops.bus;
  const center=tile.y+280+(tile.dy||0);
  return {x,y:center+(doorY<center?-24:24),doorY};
 });
 for(let k=0;k<2;k++){
  const platform={x:platforms[k].x,y:platforms[k].doorY};
  const t=k*23000,bus=silverBusAt(t,platforms);
  const stood=p=>({...p,c:1,s:0,halfLength:7,halfWidth:7});
  const walkable=p=>!blocker('street',p.x,p.y,world,true)&&!stationaryRoadOverlap(roadVehicleFootprint(bus),stood(p));
  assert.equal(sameSilverDoor(bus,bus,bus.atStop),true);
  assert.deepEqual(silverCurbLanding(platform,bus,walkable),platform);
  const victim=stood(platform);
  const alt=silverCurbLanding(platform,bus,p=>walkable(p)&&!stationaryRoadOverlap(victim,stood(p)));
  if(alt)assert.ok(Math.hypot(alt.x-platform.x,alt.y-platform.y)<=16);
  assert.equal(silverCurbLanding(platform,bus,()=>false),null);
  assert.deepEqual(silverBusAt(t,platforms),bus);
  const later=silverBusAt(t+12000,platforms);
  assert.equal(later.stopped,false);assert.notEqual(later.x,bus.x);
 }
});