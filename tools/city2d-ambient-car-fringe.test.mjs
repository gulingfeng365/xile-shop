import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {region,simulate,width,column,row,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {avenues} from '../site/city2d-corridors.js';
import {camera} from '../site/city2d-orbit.js';
import * as traffic from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';

const main=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const usesFringe=main.includes('traffic.push(...ambientCarFringe(world,cam,ambientTime,traffic))');
function setup(){
 const world=region(simulate(0));expand(world,0,()=>{});
 const q=avenues.find(q=>q.city===0&&q.tram),i=q.left+1,j=q.j-1;
 const tile=world.at(i*width,originY(j)),west=world.at((i-1)*width,originY(j));
 const before=14975,after=15150,id='h11595/9399/-1';
 const tail=traffic.flows(west,after).find(v=>v.route===id);
 assert.equal(tile.key,241531653);assert.equal(west.key,241531652);
 assert.equal(tail?.shape,'v-moon');assert.equal(tail.bus,false);
 const cam=camera(0,tile.x+320,tail.y,640,600,1,-tile.x,300-tail.y);
 assert.equal(cam.left,tile.x);assert.equal(column(cam.right),i);
 assert.equal(row(cam.top),j);assert.equal(row(cam.bottom),j);
 return {world,tile,west,before,after,id,tail,cam}
}
test('a westbound camper keeps its identity until the real body leaves the frame',()=>{
 const {world,tile,before,after,id,tail,cam}=setup();
 const footprint=traffic.roadVehicleFootprint;
 assert.ok(tail.x<cam.left);
 assert.ok(tail.x+footprint(tail).halfLength>cam.left+95);
 assert.ok(tail.y-footprint(tail).halfWidth>cam.top&&tail.y+footprint(tail).halfWidth<cam.bottom);
 const ambient=createAmbientMotion(),clearance=traffic.createRoadClearance(),queues=traffic.junctionTraffic();
 function frame(t){
  const actors=traffic.flows(tile,t);
  if(usesFringe)actors.push(...traffic.ambientCarFringe(world,cam,t,actors));
  const scheduled=traffic.responseTraffic(queues(actors,new Map(),t,world),[],[]);
  return ambient(clearance(scheduled,[],t,footprint,null,world),t,{world,footprint,isVisible:()=>true})
 }
 const prior=frame(before).find(v=>v.route===id);
 assert.ok(prior);assert.ok(prior.x>=cam.left);
 const next=frame(after).find(v=>v.route===id);
 assert.ok(next);assert.equal(next.x,tail.x);assert.ok(next.x<prior.x);
 assert.equal(frame(17800).some(v=>v.route===id),false);
});
test('fringe sampling is bounded, excludes buses, and does not duplicate ordinary cars',()=>{
 const {world,after,id,tail,cam}=setup();
 if(!usesFringe)return;
 const points=[];
 const probe={top:world.top,at(x,y){points.push([x,y]);return world.at(x,y)}};
 assert.equal(traffic.ambientCarFringe(probe,cam,after,[tail]).some(v=>v.route===id),false);
 assert.ok(points.length>0&&points.length<=8);
 const i=column(cam.left),j=row(cam.top);
 for(const [x,y] of points){assert.ok(Math.abs(column(x)-i)<=1&&Math.abs(row(y)-j)<=1)}
 for(let t=after;t<after+12000;t+=300)
  assert.ok(traffic.ambientCarFringe(world,cam,t).every(v=>!v.bus));
 assert.deepEqual(traffic.ambientCarFringe(probe,cam,null),[]);
});
