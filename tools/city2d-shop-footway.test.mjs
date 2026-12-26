import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {findFootPath} from '../site/city2d-journey-guide.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const target=[7844220,8347161];
const walkable=(x,y)=>!blocker('street',x,y,world,true);
function clear(x,y,u,v){
 const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)*2));
 for(let i=1;i<=n;i++)if(!walkable(x+(u-x)*i/n,y+(v-y)*i/n))return false;
 return true;
}
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {pedestrianVehicleBlocked,roadVehicleFootprint} from '../site/city2d-traffic.js';
const shop=streetStops.shop.slice(0,2),tile=world.at(...shop);
const road=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y)==='road';
for(const [start,end] of [[shop,target],[target,shop]])for(const traffic of [false,true]){
 test('shop footway to/from University Road '+start[0]+' traffic='+traffic,()=>{
  const bodies=traffic?[roadVehicleFootprint({x:tile.x+800,y:tile.y+244,angle:Math.PI,shape:'sedan'})]:[];
  const passable=(x,y)=>walkable(x,y)&&!pedestrianVehicleBlocked(bodies,x,y,x,y);
  const safe=(x,y,u,v)=>clear(x,y,u,v)&&!pedestrianVehicleBlocked(bodies,x,y,u,v);
  const path=findFootPath(start,end,{width:world.w,cell:10,maxNodes:900,passable,edgePassable:safe,costAt:(x,y)=>road(x,y)?7:0});
  assert.ok(path.length);
  let prev=start;
  for(const q of [...path,end]){
   assert.ok(safe(...prev,...q));
   const n=Math.max(1,Math.ceil(Math.hypot(q[0]-prev[0],q[1]-prev[1])*2));
   for(let i=1;i<=n;i++)assert.ok(!road(prev[0]+(q[0]-prev[0])*i/n,prev[1]+(q[1]-prev[1])*i/n),'left the pavement');
   prev=q;
  }
 });
}
test('lamp still renders with a blocking base outside the path',()=>{
 const lamp=tile.streetLights.find(p=>p.x>750&&p.y<210);
 assert.ok(lamp&&tile.streetLights.length===6);
 assert.equal(blocker('street',tile.x+lamp.x,tile.y+lamp.y,world,true),'metal');
 assert.ok(!road(tile.x+lamp.x,tile.y+lamp.y));
 assert.equal(blocker('street',tile.x+810,tile.y+202,world,true),'metal');
});
