import assert from 'node:assert/strict';
import {test} from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {streetStops,blocker}=await import('../site/city2d-geometry.js');
const {streetBusAccess}=await import('../site/city2d-vehicles.js');
const {compilePhysicalBus,silverRightBus,silverRightRunAt}=await import('../site/city2d-physical-bus.js');
const {createAmbientMotion,createTransitPriority}=await import('../site/city2d-ambient-motion.js');
const {streetBusStandingPoint,pedestrianVehicleBlocked,roadVehicleFootprint,visibleStreetBusBoarding,flows,junctionTraffic,createRoadClearance,ordinaryApproachGuard}=await import('../site/city2d-traffic.js');
const {installation,instruction}=await import('../site/city2d-junction.js');
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const route=compilePhysicalBus(w,silverRightBus);
assert.ok(route);
const stops=route.stations.map(s=>({x:s.footX,y:s.footY}));
const local=p=>[-1,0,1].flatMap(i=>[-1,0,1].map(j=>w.at(p.x+840*i,p.y+720*j)));
const blocks=[...new Set(stops.flatMap(local))].filter(Boolean);
const fp=v=>({...roadVehicleFootprint(v),level:'surface',kind:v.bus?'bus':'car',route:v.route});
const sample=(key,t)=>silverRightRunAt(t,route,key),q=junctionTraffic(),f=createRoadClearance(),move=createAmbientMotion(),pr=createTransitPriority();
test('an actual University Road traffic body blocks the same threshold that Silver boarding draws',()=>{
const found=new Set();
const limit=Math.max(route.cycleMs*2,253000);
for(let t=0;t<=limit;t+=40){
 const b=sample(null,t),a=streetBusAccess(b);if(!b)continue;
 const solid=b.stopped&&a?[fp(b)]:[];
 if(a)solid.unshift({x:a.curbX,y:a.curbY,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface'});
 const rules=new Map();for(const tile of blocks){const node=installation(tile),rule=node?.signal&&instruction(node,t*50,[],[]);if(rule)rules.set(tile,{...rule,node})}
 const v=q(blocks.flatMap(tile=>flows(tile,t)),rules,t);
 const list=move(f(v,solid,t,fp),t,{world:w,footprint:fp,solid,busPriority:pr(b.stopped?[b]:[],t,{world:w,sample,footprint:fp}),canAdvance:ordinaryApproachGuard(rules)}).map(fp);
 if(a&&!found.has(b.atStop)){
  const old=!(blocker('street',a.curbX,a.curbY,w,true))&&Math.hypot(a.curbX-b.doorX,a.curbY-b.doorY)<44;
  const crossed=list.find(o=>pedestrianVehicleBlocked([o],a.curbX,a.curbY,a.thresholdX,a.thresholdY));
  if(old&&crossed){
   found.add(b.atStop);
   assert.equal(visibleStreetBusBoarding(b,b,a.curbX,a.curbY,{walkable:(x,y)=>!blocker('street',x,y,w,true),
      bodies:[...list,fp(b)]}),false);
   assert.equal(visibleStreetBusBoarding(b,b,a.curbX,a.curbY,{walkable:(x,y)=>!blocker('street',x,y,w,true),
      bodies:[...list.filter(v=>v!==crossed),fp(b)]}),true,'same door reopens when the real blocker is clear');
  }
 }
 if(found.size===2)break;
}

// Priority can clear every live doorway. Exercise a stopped road vehicle
// directly across each threshold even when no random car remains there.
for(const phase of [1,9001+route.legs[0].travel]){
 const bus=sample(null,phase),door=streetBusAccess(bus),p=streetBusStandingPoint(bus);
 const car=fp({x:door.thresholdX,y:door.thresholdY,angle:bus.angle,shape:'sedan',route:'h1/2/1'});
 const board=bodies=>visibleStreetBusBoarding(bus,bus,p.x,p.y,{walkable:(x,y)=>!blocker('street',x,y,w,true),bodies});
 assert.equal(board([fp(bus),car]),false);
 assert.equal(board([fp(bus)]),true);
}
});
for(const i of [0,1])test('both directions retain only the painted physical door: '+route.stations[i].name,()=>{
 const phase=i?9000+route.legs[0].travel+.5:.5;
 const b=sample(null,phase),a=streetBusAccess(b);
 const walkable=(x,y)=>!blocker('street',x,y,w,true),bodies=[fp(b)];
 assert.equal(a.side,1);
 assert.equal(visibleStreetBusBoarding(b,b,a.curbX,a.curbY,{walkable,bodies}),true);
 assert.equal(visibleStreetBusBoarding(b,b,2*b.x-a.curbX,2*b.y-a.curbY,{walkable,bodies}),false);
 assert.equal(visibleStreetBusBoarding(b,{...b,doorX:b.doorX+2},a.curbX,a.curbY,{walkable,bodies}),false);
 assert.equal(visibleStreetBusBoarding(b,{...b,stopped:false},a.curbX,a.curbY,{walkable,bodies}),false);
 assert.equal(visibleStreetBusBoarding(b,{...b,alightOnly:true},a.curbX,a.curbY,{walkable,bodies}),false);
 const under={...fp(b),kind:'car',route:'lower-level',level:'underpass'};
 assert.equal(visibleStreetBusBoarding(b,b,a.curbX,a.curbY,{walkable,bodies:[fp(b),under]}),true);
});

test('certified Apricot route boards at both actual curb points without rejecting its own doors',async()=>{
 const {apricotBusAt,compileApricotBus}=await import('../site/city2d-physical-bus.js');
 const apricot=compileApricotBus(w);assert.ok(apricot);
 for(const t of [0,9000+apricot.legs[0].travel+.01]){
  const b=apricotBusAt(t,apricot),door=streetBusAccess(b),own=fp(b),p=streetBusStandingPoint(b);
  const walkable=(x,y)=>!blocker('street',x,y,w,true);
  assert.equal(visibleStreetBusBoarding(b,b,p.x,p.y,{walkable,bodies:[own]}),true);
  assert.equal(visibleStreetBusBoarding(b,{...b,vehicleId:'old-seat'},p.x,p.y,{walkable,bodies:[own]}),false);
 }
});
