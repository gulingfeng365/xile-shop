import {test} from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {compilePhysicalBus,silverRightRunAt} from '../site/city2d-physical-bus.js';
import {silverRightBus as spec} from '../site/city2d-physical-bus.js';
import {stationaryRoadOverlap,roadVehicleFootprint,createRoadClearance} from '../site/city2d-traffic.js';
import {createTransitPriority,createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {localLane} from '../site/city2d-grid.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const route=compilePhysicalBus(world,spec);
const sample=(_,t)=>({...silverRightRunAt(t,route),vehicleId:spec.key});
const footprint=v=>({...roadVehicleFootprint(v),level:'surface',route:v.route,kind:v.bus?'bus':'car'});
for(const fps of [15,30,60,120])for(const start of [0,route.legs[0].travel+9000]){
 test('silver departure at '+start+' ms avoids new queue, keeps adjacent lane '+fps+' fps',()=>{
  const origin=sample(null,start),d=Math.sign(Math.cos(origin.angle));
  assert.ok(origin.atStop&&origin.stopped);
  for(const lane of [localLane,0]){
   const resolve=createRoadClearance(),move=createAmbientMotion(),priority=createTransitPriority();
   const car={x:origin.x+d*240,y:origin.y+d*lane,angle:origin.angle,axis:0,d,shape:'sedan',route:'h1/1/'+d,stopped:true,brake:true};
   let first=null;
   for(let i=0;i<fps*13;i++){
    const t=start+i*1000/fps,bus=sample(null,t),solid=[footprint(bus)];
    const busPriority=priority([bus],t,{world,sample,footprint});
    const [actual]=move(resolve([car],solid,t,footprint,null,world),t,{world,solid,footprint,busPriority});
    if(actual){
     first??=i;
     assert.ok(!stationaryRoadOverlap(footprint(actual),solid[0]),'contact at '+(t-start)+' ms');
    }else assert.equal(first,null,'never erase a visible car');
   }
   if(lane)assert.equal(first,0);
   else assert.ok(first>9*fps&&first<13*fps,'queue can appear once clear');
  }
 });
}

test('distant departure leaves crossing traffic and existing drivers alone',()=>{
 const bus=sample(null,0),solid=[footprint(bus)];
 const busPriority=createTransitPriority()([bus],0,{world,sample,footprint});
 const car={x:bus.x+240,y:bus.y,angle:0,shape:'sedan',route:'seen'};
 const opts={world,solid,footprint},move=createAmbientMotion();
 assert.equal(move([car],0,opts)[0].x,car.x);
 assert.equal(move([{...car,x:car.x+4}],50,{...opts,busPriority})[0].x,car.x+4);
 assert.equal(createAmbientMotion()([{...car,angle:Math.PI/2}],0,{...opts,busPriority}).length,1);
 assert.deepEqual(createTransitPriority()([bus],0,{world,footprint,sample:(key,t)=>t>6000?null:sample(key,t)}),[]);
});
