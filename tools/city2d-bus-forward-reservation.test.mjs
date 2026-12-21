import {test} from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {compilePhysicalBus,compiledPhysicalBusAt} from '../site/city2d-physical-bus.js';
import {campusFederalBus as spec} from '../site/city2d-campus-federal-bus.js';
import {stationaryRoadOverlap,roadVehicleFootprint,createRoadClearance} from '../site/city2d-traffic.js';
import {createTransitPriority,createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {localLane} from '../site/city2d-grid.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const route=compilePhysicalBus(world,spec);
const sample=(_,t)=>({...compiledPhysicalBusAt(t,route),vehicleId:spec.key});
const footprint=v=>({...roadVehicleFootprint(v),level:'surface',route:v.route,kind:v.bus?'bus':'car'});
for(const fps of [15,30,60,120])for(const d of [1,-1]){
 test('new slow sedan cannot spawn in the arriving campus bus path '+d+' at '+fps+' fps',()=>{
  const start=d>0?120000:route.cycleMs-120000;
  const origin=sample(null,start);
  assert.ok(Math.cos(origin.angle)*d>.99);
  for(const lane of [0,localLane]){
   const resolve=createRoadClearance(),move=createAmbientMotion(),priority=createTransitPriority();
   let count=0;
   for(let i=0;i<fps*5;i++){
    const t=start+i*1000/fps,bus=sample(null,t);
    const car={x:origin.x+d*(240+70*i/fps),y:origin.y+lane,angle:origin.angle,axis:0,d,shape:'sedan',route:'h1/1/'+d};
    const solid=[footprint(bus)],busPriority=priority([bus],t,{world,sample,footprint});
    const [actual]=move(resolve([car],solid,t,footprint,null,world),t,{world,solid,footprint,busPriority});
    if(actual){
     count++;
     assert.ok(!stationaryRoadOverlap(footprint(actual),solid[0]),'contact at '+(t-start)+' ms');
    }
   }
   if(lane)assert.equal(count,5*fps);
   else assert.ok(count>0&&count<5*fps,'deferred only until safe');
  }
 });
}
