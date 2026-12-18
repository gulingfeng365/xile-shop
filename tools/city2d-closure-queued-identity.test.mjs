import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {roadVehicleFootprint,stationaryRoadOverlap,responseTraffic} from '../site/city2d-traffic.js';

const closure={l:300,r:450,t:-45,b:45};
const vehicle=(route,x)=>({route,x,y:0,angle:0,style:'compact',axis:0,d:1});
const rear=vehicle('rear',227),front=vehicle('front',296);
function fixture(){
 const step=createAmbientMotion(),world={};
 return (actors,t,{closed=false,visible=true,solid=[]}={})=>{
  const suppressedRoutes=new Set();
  const nominal=responseTraffic(actors,[],closed?[closure]:[],suppressedRoutes);
  return step(nominal,t,{world,footprint:roadVehicleFootprint,suppressedRoutes,isVisible:()=>visible,solid})
 }
}
test('same-lane closure retains an already rendered car and releases the same ID',()=>{
 const step=fixture();
 assert.equal(stationaryRoadOverlap(roadVehicleFootprint(rear),roadVehicleFootprint(front)),false);
 assert.equal(step([rear,front],0).length,2);
 const stopped=step([rear,front],50,{closed:true});
 assert.equal(stopped.length,2);
 const retained=stopped.find(v=>v.route==='front');
 assert.deepEqual([retained.x,retained.y,retained.brake],[front.x,front.y,true]);
 assert.equal(stationaryRoadOverlap(...stopped.map(roadVehicleFootprint)),false);
 const released=step([vehicle('rear',235),vehicle('front',304)],100);
 const moving=released.find(v=>v.route==='front');
 assert.ok(moving.x>front.x&&moving.x<=304);
 assert.notEqual(moving.brake,true);
 assert.equal(stationaryRoadOverlap(...released.map(roadVehicleFootprint)),false);
});
test('closure does not invent an unrendered, offscreen, or newly obstructed car',()=>{
 let step=fixture();
 assert.equal(step([rear,front],0,{closed:true}).some(v=>v.route==='front'),false);
 step=fixture();
 step([rear,front],0);
 assert.equal(step([rear,front],50,{closed:true,visible:false}).some(v=>v.route==='front'),false);
 step=fixture();
 step([rear,front],0);
 const blocked=step([rear,front],50,{closed:true,solid:[roadVehicleFootprint(front)]});
 assert.equal(blocked.some(v=>v.route==='front'),false);
});
