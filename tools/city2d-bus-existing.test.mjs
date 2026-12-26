import {createDispatch} from '../development/society/world63-bus-dispatch.mjs';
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
  const fleet=createDispatch({routes:[t=>sample(null,t)],initialMs:start,nodes:[]});
  let contact=null;
  for(let i=0;i<=fps*10;i++){
   const t=start+i*1000/fps,bus=fleet.read(spec.key),solid=[footprint(bus)];
   const car={x:origin.x-100+speed*(i/fps-9.5),y:origin.y,angle:0,axis:0,d:1,shape:'sedan',route:'h1/1/1',stopped:!speed,brake:!speed};
   const busPriority=priority([bus],bus.phase,{world,sample,footprint});
   const [actual]=move(resolve([car],solid,t,footprint,null,world),t,{world,solid,footprint,busPriority,isVisible:()=>true});
   assert.ok(actual,'pre-existing queue must remain visible');
   const body=footprint(actual);
   if(i<fps*10)assert.ok(fleet.advance({motionMs:start+(i+1)*1000/fps,bodies:[body]}));
   if(!i)assert.equal(car.x,actual.x);
   if(stationaryRoadOverlap(body,solid[0]))contact??={ms:Math.round(t-start),dx:body.x-bus.x,dy:body.y-bus.y};
  }
  assert.equal(contact,null);
  const passenger=fleet.read(spec.key);
  assert.ok(passenger.phase<route.cycleMs);
  assert.equal(passenger.boardable,false);
  assert.deepEqual(fleet.read(spec.key),passenger);
  assert.equal(fleet.advance({motionMs:passenger.observedMs,bodies:[]}),false);
  for(let n=1;n<=70;n++){
   assert.ok(fleet.advance({motionMs:passenger.observedMs+n*100,bodies:[]}));
   const station=fleet.read(spec.key);
   assert.ok(station.phase<=passenger.phase+n*100+.001);
   if(station.boardable){assert.equal(station.atStop,origin.atStop);break}
  }
  assert.ok(fleet.read(spec.key).boardable);
 });
}

import {installation,instruction} from '../site/city2d-junction.js';
import {originY,width} from '../site/city2d-region.js';
import {compileApricotBus,apricotBusAt} from '../site/city2d-physical-bus.js';
const apricot=compileApricotBus(world);
const node=installation(world.at(9404*width,originY(11617)));
const bar=node.y-node.bars[1];
const service=t=>apricotBusAt(t,apricot);
const front=b=>b.y+footprint(b).halfLength;
test('apricot 6, 24 cycles, stop behind bar, respect occupied zebra, release after rear',()=>{
 let waited=0;
 for(let cycle=0;cycle<24;cycle++){
  const start=cycle*apricot.cycleMs+26000;
  const fleet=createDispatch({initialMs:start,routes:[service],nodes:[node]});
  const person={x:node.x-30,y:node.y-50,c:1,s:0,halfLength:8,halfWidth:8,level:'surface',kind:'pedestrian'};
  let held=false,entered=false;
  for(let i=1;i<=1800;i++){
   const t=start+i*10,prev=fleet.read(apricot.key);
   assert.ok(fleet.advance({motionMs:t,bodies:i<=700?[person]:[]}));
   const b=fleet.read(apricot.key);
   if(b.reason==='signal'){held=true;assert.ok(front(b)<bar)}
   if(front(prev)<bar&&front(b)>=bar){
    assert.ok(i>700);
    assert.equal(instruction(node,Math.round(t)*50).lights[1],2);
    assert.equal(fleet.reservation(node.key),apricot.key);
    entered=true;
   }
   if(entered&&b.y-footprint(b).halfLength>node.y+node.bars[1]+1){
    assert.equal(fleet.reservation(node.key),null);break;
   }
  }
  if(held)waited++;
  assert.ok(entered);
  assert.equal(fleet.reservation(node.key),null);
 }
 assert.ok(waited);
});

test('a delayed run survives host handoff without clock catch-up or fake doors',()=>{
 const routes=[service],nodes=[node],initialMs=26000;
 const f=createDispatch({routes,nodes,initialMs});
 const block={x:node.x,y:node.y,c:1,s:0,halfLength:10,halfWidth:10,kind:'pedestrian'};
 for(let i=1;i<=100;i++)assert.ok(f.advance({motionMs:initialMs+100*i,bodies:[block]}));
 const checkpoint=f.snapshot(),before=f.read(apricot.key);
 assert.ok(before.reason&&before.stopped&&!before.boardable);
 const opts={routes,nodes,initialMs:checkpoint.at,checkpoint};
 assert.throws(()=>createDispatch({...opts,checkpoint:{...checkpoint}}));
 assert.throws(()=>createDispatch({...opts,routes:[t=>service(t+2000)]}));
 const g=createDispatch(opts);
 assert.deepEqual(g.read(apricot.key),before);
 assert.ok(!g.advance({motionMs:checkpoint.at+500,bodies:[]}));
 for(let n=1;n<=120;n++){
  const tick={motionMs:checkpoint.at+n*100,bodies:[]};
  assert.ok(g.advance(tick)&&f.advance(tick));
  assert.deepEqual(g.read(apricot.key),f.read(apricot.key));
 }
 assert.ok(g.read(apricot.key).phase>before.phase);
});

for(const dt of [100,200,250])test('silver nose waits for a crossing car clearing between two frames '+dt,()=>{
 const start=12000,bus=sample(null,start),shape=footprint(bus),routes=[t=>sample(null,t)];
 const fleet=createDispatch({routes,nodes:[],initialMs:start-10});
 const car=footprint({angle:Math.PI/2,x:bus.x,y:bus.y,shape:'sedan',route:'cross:1'});
 car.x+=shape.halfLength+car.halfWidth+dt*.05;
 car.y+=shape.halfWidth+car.halfLength-dt*.10;
 assert.ok(fleet.advance({motionMs:start,bodies:[car]}));
 const token=fleet.snapshot();
 const restored=createDispatch({routes,nodes:[],initialMs:start,checkpoint:token});
 const mid={...car,y:car.y+dt*.08},exit={...car,y:car.y+dt*.16};
 assert.ok(stationaryRoadOverlap(footprint(sample(null,start+dt/2)),mid));
 assert.ok(!stationaryRoadOverlap(footprint(sample(null,start+dt)),exit));
 car.y+=1000; // source frames are mutable, the retained pose must be independent
 for(const f of [fleet,restored]){
  assert.ok(f.advance({motionMs:start+dt,bodies:[exit]}));
  const held=f.read(spec.key);
  assert.equal(held.reason,'traffic');
  assert.ok(held.x+shape.halfLength<exit.x-exit.halfWidth);
  assert.ok(f.advance({motionMs:start+2*dt,bodies:[{...exit,y:exit.y+dt*.16}]}));
  assert.ok(f.read(spec.key).x>held.x);
 }
});
test('parallel car and rejected duplicate frame do not jam the adjacent lane',()=>{
 const start=12000,bus=sample(null,start),routes=[t=>sample(null,t)];
 const f=createDispatch({routes,nodes:[],initialMs:start});
 const car=footprint({angle:0,x:bus.x+150,y:bus.y+localLane,shape:'sedan',route:'east:2'});
 assert.ok(f.advance({motionMs:start+100,bodies:[car]}));
 const before=f.read(spec.key);
 assert.equal(f.advance({motionMs:start+200,bodies:[car,car]}),false);
 assert.deepEqual(f.read(spec.key),before);
 assert.ok(f.advance({motionMs:start+200,bodies:[{...car,x:car.x+15}]}));
 assert.equal(f.read(spec.key).phase,start+200);
});
import {localLane} from '../site/city2d-grid.js';

import {campusFederalBus} from '../site/city2d-campus-federal-bus.js';
import {compiledPhysicalBusAt} from '../site/city2d-physical-bus.js';
const campus=compilePhysicalBus(world,campusFederalBus);
const scheduled=t=>({...compiledPhysicalBusAt(t,campus),vehicleId:campusFederalBus.key+':vehicle'});
for(const dt of [16,80,250])test('University East: a queued street bus behind the door blocks the entire scheduled hull '+dt,()=>{
 const at=scheduled(100);
 assert.equal(at.atStop,'大学路东站');
 const queue=footprint({route:'h11593/9465/-1',bus:true,x:at.footX+128.25,y:at.footY+36.94,angle:Math.PI});
 assert.ok(stationaryRoadOverlap(footprint(at),queue));
 const routes=[scheduled],nodes=[],f=createDispatch({routes,nodes,initialMs:100});
 assert.equal(f.read(at.route).boardable,false);
 assert.ok(f.advance({motionMs:100+dt,bodies:[queue]}));
 const held=f.read(at.route);
 assert.equal(held.boardable,false);
 assert.equal(held.phase,100);
 assert.equal(held.reason,'traffic');
 const restored=createDispatch({routes,nodes,initialMs:100+dt,checkpoint:f.snapshot()});
 assert.deepEqual(restored.read(at.route),held);
 for(const host of [f,restored]){
  assert.ok(host.advance({motionMs:100+2*dt,bodies:[{...queue,route:'other',y:at.y+72}]}));
  const open=host.read(at.route);
  assert.equal(open.phase,100+dt);
  assert.equal(open.boardable,true);
  assert.equal(open.vehicleId,at.vehicleId);
 }
});
