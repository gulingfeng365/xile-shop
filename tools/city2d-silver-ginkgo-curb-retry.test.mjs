import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {surveyedCurbExit,pedestrianRoadPlace,localFootwaySpan} from '../site/city2d-streets.js';
import {roadVehicleFootprint,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
import {journeyGuide} from '../site/city2d-journey-guide.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const tile=world.at(9337*width,originY(11592)),foot=[7843330,8346716];
const curb=[7843330,8346766],target={name:'银杏路南侧街段',x:7843330,y:8346816};
const original=[7843394,8346716],blockedStep={x:7843350,y:foot[1]};
const sedan=(x,y)=>roadVehicleFootprint({x,y,shape:'sedan',angle:0});
const staticCar=sedan(...original);
function clearWith(bodies,a,b,u,v){
 if(pedestrianVehicleBlocked(bodies,a,b,u,v))return false;
 const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
 for(let i=1;i<=n;i++){
  if(blocker('street',a+(u-a)*i/n,b+(v-b)*i/n,world,true))return false;
 }
 return true;
}

test('the existing southern curb is eligible only when its whole short exit is clear',()=>{
 assert.equal(tile.key,241469105);
 assert.equal(pedestrianRoadPlace(tile,...foot),'road');
 assert.equal(pedestrianRoadPlace(tile,...original),'zebra');
 assert.deepEqual(localFootwaySpan(tile,'horizontal',foot[0]-tile.x,1),[516,536]);
 assert.equal(clearWith([staticCar],...foot,blockedStep.x,blockedStep.y),false);
 const query=bodies=>surveyedCurbExit(tile,foot,target,(...args)=>clearWith(bodies,...args));
 assert.deepEqual(query([staticCar]),curb);
 assert.equal(pedestrianRoadPlace(tile,...curb),null);
 // This extra rectangle is an explicit test obstacle, not a real curb car.
 assert.equal(query([staticCar,sedan(...curb)]),null);
});

test('a blocked walking job retries from its own feet and retains the original destination',()=>{
 let time=0,feet=foot,active=null;
 const itinerary=[],states=[],markerWrites=[];
 const guide=journeyGuide({
  now:()=>time,atPlatform:()=>false,canWalk:()=>true,currentPosition:()=>feet,
  startWalk:()=>active=[[blockedStep.x,blockedStep.y]],
  continueWalk:marker=>{
   itinerary.push({from:[...feet],to:[marker.x,marker.y]});
   const next=surveyedCurbExit(tile,feet,marker,(...args)=>clearWith([staticCar],...args));
   return next?(active=[next]):null;
  },
  segmentEnded:next=>next===active&&next.length===0,walkActive:next=>next===active&&next.length>0,
  stopWalk:next=>{if(next===active)active=null},setMarker:m=>markerWrites.push(m),
  clearMarker:()=>{},publish:u=>states.push(u?.state),
  retryWhen:p=>pedestrianVehicleBlocked([staticCar],...feet,p.x,p.y),
  blockedRetryDelay:6000,blockedRetryLimit:Infinity,
 });
 assert.equal(guide.start({name:target.name},'步行',target,{retryObstructions:true}),true);
 assert.equal(guide.obstruct(active,blockedStep),true);
 assert.equal(states.at(-1),'waiting');
 time=249;guide.tick();
 assert.equal(itinerary.length,0);
 time=250;guide.tick();
 assert.equal(states.at(-1),'walking');
 assert.deepEqual(active,[curb]);
 assert.deepEqual(itinerary,[{from:foot,to:[target.x,target.y]}]);
 assert.equal(markerWrites.length,1);
 // Advance the test controller, not a live avatar. The next plan must start
 // at the verified curb rather than skip ahead, reopen a route, or reset.
 feet=curb;active.shift();guide.tick();
 assert.deepEqual(itinerary.at(-1),{from:curb,to:[target.x,target.y]});
 assert.equal(markerWrites.length,1);
});
