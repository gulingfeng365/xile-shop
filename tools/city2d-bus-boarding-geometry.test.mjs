import assert from 'node:assert/strict';
import {test} from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand,districts} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {placeBlock} from '../site/city2d-grid.js';
import {streetBusAccess} from '../site/city2d-vehicles.js';
import {silverBusAt} from '../site/city2d-traffic-clock.js';
import {createAmbientMotion,createTransitPriority} from '../site/city2d-ambient-motion.js';
import {pedestrianVehicleBlocked,roadVehicleFootprint,visibleStreetBusBoarding,flows,junctionTraffic,createRoadClearance,ordinaryApproachGuard} from '../site/city2d-traffic.js';
import {installation,instruction} from '../site/city2d-junction.js';
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const stops=[districts.find(q=>q[0]==='银杏路'),['大学路',...placeBlock(0,1,0)]].map(([,i,j])=>{
 const t=w.at(i*width,originY(j)),[x,y]=t.key?t.stops['stop'+t.key]:streetStops.bus;
 const c=t.y+280+(t.dy||0);return {x,y:c+(y<c?-24:24),doorY:y}
});
const local=p=>[-1,0,1].flatMap(i=>[-1,0,1].map(j=>w.at(p.x+840*i,p.y+720*j)));
const blocks=[...new Set(stops.flatMap(local))].filter(Boolean);
const fp=v=>({...roadVehicleFootprint(v),level:'surface',kind:v.bus?'bus':'car',route:v.route});
const sample=(key,t)=>silverBusAt(t,stops,key),q=junctionTraffic(),f=createRoadClearance(),move=createAmbientMotion(),pr=createTransitPriority();
test('an actual University Road traffic body blocks the same threshold that Silver boarding draws',()=>{
const found=new Set();
for(let t=0;t<=253000;t+=40){
 const b=sample(null,t),a=streetBusAccess(b),solid=[fp(b)];
 if(a)solid.unshift({x:a.curbX,y:a.curbY,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface'});
 const rules=new Map();for(const tile of blocks){const node=installation(tile),rule=node?.signal&&instruction(node,t*50,[],[]);if(rule)rules.set(tile,{...rule,node})}
 const v=q(blocks.flatMap(tile=>flows(tile,t)),rules,t);
 const list=move(f(v,solid,t,fp),t,{world:w,footprint:fp,solid,busPriority:pr([b],t,{world:w,sample,footprint:fp}),canAdvance:ordinaryApproachGuard(rules)}).map(fp);
 if(a&&!found.has(b.atStop)){
  const old=!(blocker('street',a.curbX,a.curbY,w,true))&&Math.hypot(a.curbX-b.doorX,a.curbY-b.doorY)<44;
  const crossed=list.find(o=>pedestrianVehicleBlocked([o],a.curbX,a.curbY,a.thresholdX,a.thresholdY));
  if(old&&crossed){
   found.add(b.atStop);
   assert.equal(t,253000);
   assert.equal(crossed.route,'h11593/9363/-1');
   assert.equal(visibleStreetBusBoarding(b,b,a.curbX,a.curbY,{walkable:(x,y)=>!blocker('street',x,y,w,true),
      bodies:[...list,fp(b)]}),false);
   assert.equal(visibleStreetBusBoarding(b,b,a.curbX,a.curbY,{walkable:(x,y)=>!blocker('street',x,y,w,true),
      bodies:[...list.filter(v=>v!==crossed),fp(b)]}),true,'same door reopens when the real blocker is clear');
  }
 }
 if(found.size===2)break;
}

assert.deepEqual([...found],['大学路']);
});
for(const phase of [0,23000])test('both directions retain only the painted physical door: '+phase,()=>{
 const b=sample(null,phase),a=streetBusAccess(b);
 const walkable=(x,y)=>!blocker('street',x,y,w,true),bodies=[fp(b)];
 assert.equal(visibleStreetBusBoarding(b,b,a.curbX,a.curbY,{walkable,bodies}),true);
 const side=(a.thresholdY-b.y)<0?-1:1;
 assert.equal(visibleStreetBusBoarding(b,b,a.thresholdX,b.y-side*45,{walkable,bodies}),false);
 assert.equal(visibleStreetBusBoarding(b,{...b,doorX:b.doorX+2},a.curbX,a.curbY,{walkable,bodies}),false);
 assert.equal(visibleStreetBusBoarding(b,{...b,stopped:false},a.curbX,a.curbY,{walkable,bodies}),false);
 assert.equal(visibleStreetBusBoarding(b,{...b,alightOnly:true},a.curbX,a.curbY,{walkable,bodies}),false);
 const under={...fp(b),kind:'car',route:'lower-level',level:'underpass'};
 assert.equal(visibleStreetBusBoarding(b,b,a.curbX,a.curbY,{walkable,bodies:[fp(b),under]}),true);
});

test('certified Apricot route boards at both actual curb points without rejecting its own doors',async()=>{
 const {apricotBusAt,compileApricotBus}=await import('../site/city2d-physical-bus.js');
 const route=compileApricotBus(w);assert.ok(route);
 for(const t of [0,9000+route.legs[0].travel+.01]){
  const b=apricotBusAt(t,route),door=streetBusAccess(b),own=fp(b);
  const walkable=(x,y)=>!blocker('street',x,y,w,true);
  assert.equal(visibleStreetBusBoarding(b,b,door.curbX,door.curbY,{walkable,bodies:[own]}),true);
  assert.equal(visibleStreetBusBoarding(b,{...b,vehicleId:'old-seat'},door.curbX,door.curbY,{walkable,bodies:[own]}),false);
 }
});
