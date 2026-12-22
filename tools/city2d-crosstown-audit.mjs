// CITY_NATIONAL=1 node tools/city2d-crosstown-audit.mjs [shard] [count]
import assert from 'node:assert/strict';
import {region,simulate,originY} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {visibleStreetBusBoarding,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {onRoad,pedestrianRoadPlace,roadSignalGround,signalPhase} from '../site/city2d-streets.js';
import {inland,project} from '../site/city2d-nation.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {crosstown} from '../site/city2d-crosstown.js';
import {survey} from '../site/city2d-crosstown-survey.js';
import {national} from '../site/city2d-grid.js';
assert.ok(national);
const shard=Number(process.argv[2]??0),count=Number(process.argv[3]??1);
const list=Object.keys(survey).map(id=>{
 const [city,number]=id.split('|').map(Number);
 return {city,number,hub:id,name:number+' 路'}
});
const stops=new Map(),net=crosstown({list},stops),w=region(simulate(0));
w.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(w,0,()=>{},false,net.fringe);
const walkable=(x,y)=>!blocker('street',x,y,w,true);
let routes=0,blocks=0,doors=0;
for(const e of net.book.list.filter((_,i)=>i%count===shard)){
 const {j}=e;
 for(let i=e.stops[0].i;i<=e.stops[e.legs.length/2].i;i++){
  const t=w.at(i*840,originY(j));
  assert.ok(t&&!t.avenue&&!t.place?.promenade&&!t.lake&&!t.busCourt&&!t.network?.closed&&inland(...project(t.x+420,t.y+200)),e.id+' '+i);
  const g=roadSignalGround(t);
  for(const d of [-1,1]){
   for(const edge of [0,120])assert.equal(signalPhase(1020+(d*(g.x-t.x-420)-g.bars[0]-edge)/.21)[0],2);
   for(let u=0;u<840;u+=84){
    const x=t.x+u,y=t.y+t.dy+280+36*d;
    assert.ok(onRoad(t,x,y)&&clearDriveHull(w,[120,30],x,y,0),e.id+' '+i)
   }
  }
  blocks++
 }
 for(const {key,from,to} of e.legs){
  const t=net.next(1800000000000,key,from),b=net.at(w,t,key);
  const p=net.point(stops.get(from)),q=net.point(stops.get(to));
  for(const {x,y} of [p,q])assert.ok(walkable(x,y)&&!pedestrianRoadPlace(w.at(x,y),x,y),key);
  assert.ok(visibleStreetBusBoarding(b,b,p.x,p.y,{walkable,bodies:[{...roadVehicleFootprint(b),kind:'bus',route:key}]}),key);
  for(let u=0;u<2800;u+=80)for(const time of [t-b.legElapsed+18000+u,b.arrivalPhase-1-u]){
   const pose=net.at(w,time,key);
   assert.ok(clearDriveHull(w,[120,30],pose.x,pose.y,pose.angle),key+' '+u)
  }
  doors++
 }
 routes++
}
console.log({routes,blocks,doors})
