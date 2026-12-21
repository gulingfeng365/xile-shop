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

import {readFileSync} from 'node:fs';
const page=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const reserve=new Function('roadTime','busPhase','localBuses','busRightOfWay','world','silverTraffic','localRoadBody','cam',`
 const world63OwnerPlay=true,society={roadClockPaused:()=>false};
 ${page.slice(page.indexOf('   const busPriority=world63OwnerPlay'),page.indexOf('   const moving=world63OwnerPlay'))}
 return busPriority;
`);
for(const d of [-1,1])for(const lag of [0,250,800])test('campus bus reserves from visible phase after '+lag+'ms draw, direction '+d,()=>{
 const t=d>0?120000:route.cycleMs-120000,bus=sample(null,t),times=[];
 const cam={left:bus.x-150,right:bus.x+150,top:bus.y-150,bottom:bus.y+150};
 const groups=reserve(t-lag,t,[bus],createTransitPriority(),world,(k,at)=>{times.push(at);return sample(k,at)},footprint,cam);
 assert.ok(groups.length);
 assert.ok(times.every(at=>at>t),'reservation sampled behind the rendered bus');
 assert.ok(times.at(-1)>=t+3420);
 const future=sample(null,t+3350);
 assert.ok(groups[0].some(b=>stationaryRoadOverlap(footprint(future),b)));
});
