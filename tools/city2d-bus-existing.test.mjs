import {test} from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {compilePhysicalBus,silverRightRunAt} from '../site/city2d-physical-bus.js';
import {silverRightBus as spec} from '../site/city2d-physical-bus.js';
import {stationaryRoadOverlap,roadVehicleFootprint,createRoadClearance} from '../site/city2d-traffic.js';
import {createTransitPriority,createAmbientMotion} from '../site/city2d-ambient-motion.js';


const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const route=compilePhysicalBus(world,spec);
const sample=(_,t)=>({...silverRightRunAt(t,route),vehicleId:spec.key});
const footprint=v=>({...roadVehicleFootprint(v),level:'surface',route:v.route,kind:v.bus?'bus':'car'});
for(const fps of [15,30,60,120])for(const speed of [0,70]){
 test('visible silver approach queue '+speed+' at '+fps+' fps stays separate',()=>{
  const origin=sample(null,0);
  const resolve=createRoadClearance(),move=createAmbientMotion(),priority=createTransitPriority();
  const start=route.cycleMs-9500;
  let contact=null;
  for(let i=0;i<=fps*10;i++){
   const t=start+i*1000/fps,bus=sample(null,t),solid=[footprint(bus)];
   const car={x:origin.x-100+speed*(i/fps-9.5),y:origin.y,angle:0,axis:0,d:1,shape:'sedan',route:'h1/1/1',stopped:!speed,brake:!speed};
   const busPriority=priority([bus],t,{world,sample,footprint});
   const [actual]=move(resolve([car],solid,t,footprint,null,world),t,{world,solid,footprint,busPriority,isVisible:()=>true});
   assert.ok(actual,'pre-existing queue must remain visible');
   const body=footprint(actual);
   if(!i)assert.equal(car.x,actual.x);
   if(stationaryRoadOverlap(body,solid[0]))contact??={ms:Math.round(t-start),dx:body.x-bus.x,dy:body.y-bus.y};
  }
  assert.equal(contact,null);
 });
}
