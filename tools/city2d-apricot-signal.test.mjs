import {test} from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {instruction,installation} from '../site/city2d-junction.js';
import {apricotBusAt,compileApricotBus} from '../site/city2d-physical-bus.js';
import {roadVehicleFootprint} from '../site/city2d-traffic.js';
import {apricotSixEastSignal,advanceApricotSixEastSignal} from '../site/city2d-apricot-signal.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const route=compileApricotBus(world);
const gate=apricotSixEastSignal(world,route);
const moving=(p)=>p.kind==='advance'||p.kind==='clear';

test('actual 杏花6路 crosses the painted red bar on the nominal return run',()=>{
 assert.ok(gate);
 const tile=world.at(9403*width,originY(11616));
 assert.deepEqual(gate.node,installation(tile));
 assert.equal(gate.node.key,'7898520-8363360');
 const leg=1,start=18000+route.legs[0].travel+gate.legs[leg].start;
 const before=apricotBusAt(start,route),after=apricotBusAt(start+60,route),paint=gate.node.x-gate.node.bars[0];
 assert.ok(before.x+roadVehicleFootprint(before).halfLength<paint);
 assert.ok(after.x+roadVehicleFootprint(after).halfLength>paint);
 assert.equal(instruction(gate.node,(start+60)*50).lights[0],0);
 const stop=advanceApricotSixEastSignal(gate,{leg,progress:gate.legs[leg].start,worldMs:(start+60)*50,elapsedMs:60,bodies:[]});
 assert.deepEqual(stop,{kind:'signal',progress:gate.legs[leg].start});
});
test('both real legs stop a full bus before paint, wait for green and traffic clearance, then clear continuously',()=>{
 assert.ok(gate);
 const green=()=>0, yellow=()=>90000, red=()=>250000;
 for(const [leg,{start,end}] of gate.legs.entries()){
  const from=leg?18000+route.legs[0].travel:9000;
  const near=apricotBusAt(from+start,route),far=apricotBusAt(from+end,route);
  assert.ok(Math.abs(near.x-gate.near)<1e-6&&Math.abs(far.x-gate.far)<1e-6);
  assert.equal(gate.near+roadVehicleFootprint(near).halfLength+1,gate.node.x-gate.node.bars[0]);
  assert.equal(gate.far-roadVehicleFootprint(far).halfLength-1,gate.node.x+gate.node.widths[1]);
  const car={...roadVehicleFootprint({x:gate.node.x,y:gate.y,angle:Math.PI/2,shape:'sedan'}),level:'surface'};
  const walker={x:gate.node.x-15,y:gate.y+12,c:1,s:0,halfLength:7,halfWidth:7,level:'surface'};
  const run=(progress,phase,bodies=[])=>advanceApricotSixEastSignal(gate,{leg,progress,worldMs:phase(),elapsedMs:60,bodies});
  for(const phase of [red,yellow])assert.deepEqual(run(start,phase),{kind:'signal',progress:start});
  for(const actor of [car,walker])assert.deepEqual(run(start,green,[actor]),{kind:'occupied',progress:start});
  assert.equal(run(start,green,[{...car,level:'underpass'}]).kind,'advance');
  let next=run(start,green);
  assert.equal(next.progress,start+60);
  assert.ok(moving(next));
  const closeWalker={...walker,x:gate.near+130,y:gate.y};
  assert.deepEqual(run(next.progress,red,[closeWalker]),{kind:'occupied',progress:next.progress});
  for(let count=0;next.kind==='advance'&&count<100;count++){
   const prior=next.progress;
   next=run(prior,red);
   assert.ok(next.progress>prior&&next.progress-prior<=60+1e-9);
  }
  assert.deepEqual(next,{kind:'clear',progress:end});
 }
});
test('missing authoritative bodies, stale geometry, large jumps, and all-red orders never admit a bus',()=>{
 assert.ok(gate);
 const start=gate.legs[0].start;
 const run=(arg)=>advanceApricotSixEastSignal(gate,{leg:0,progress:start,worldMs:50000,elapsedMs:60,...arg});
 assert.equal(run({}).kind,'unverified');
 assert.equal(run({bodies:[{level:'surface'}]}).kind,'unverified');
 assert.equal(run({bodies:[],elapsedMs:500}).kind,'unverified');
 assert.equal(run({bodies:[],progress:start-1}).kind,'unverified');
 assert.equal(run({bodies:[],orders:[{key:gate.node.key,at:0,until:900000,mode:'东西放行'}]}).kind,'signal');
 assert.equal(apricotSixEastSignal(world,{...route,key:'not-certified'}),null);
 const shifted={...route,legs:route.legs.map(leg=>({...leg,poses:leg.poses.map(p=>({...p,y:p.y+1}))}))};
 assert.equal(apricotSixEastSignal(world,shifted),null);
});
