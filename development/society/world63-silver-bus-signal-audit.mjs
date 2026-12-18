// CITY_NATIONAL=1 node --test development/society/world63-silver-bus-signal-audit.mjs
// Record the published route mismatch; do not change service or boarding phase.
import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {compilePhysicalBus,compiledPhysicalBusAt,silverRightBus} from '../../site/city2d-physical-bus.js';
import {installation,overLine,instruction} from '../../site/city2d-junction.js';
import {pedestrianRoadPlace,junctionLights} from '../../site/city2d-streets.js';
import {ordinaryApproachGuard} from '../../site/city2d-traffic.js';
import {createTrafficClock} from '../../site/city2d-traffic-clock.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compilePhysicalBus(world,silverRightBus);assert.ok(route);
const at=1802480205842;
const palette=['#ff684d','#ffdc68','#7df3ad'];
function lights(tile,rule,t){
 const c=new Proxy({lit:[],points:[],arc(x,y){this.point=[x,y]},beginPath(){this.point=null},fill(){
  if(this.point&&palette.includes(this.fillStyle)){this.points.push(this.point);this.lit.push(this.fillStyle)}
  this.point=null
 },orbit:0},{get:(o,k)=>k in o?o[k]:()=>{}});
 junctionLights(c,tile,t,rule.lights);
 return c.lit;
}
function scene(phase, expected, mayCross){
 const clock=createTrafficClock();
 assert.ok(clock.observe({protocol:'world63-dual-phase-v1',rate:1.5,paused:false,worldMs:at,motionMs:phase,revision:3},200));
 assert.equal(clock.phase(200),phase);
 const a=compiledPhysicalBusAt(phase-25,route),b=compiledPhysicalBusAt(phase,route);
 const tile=world.at(b.x,b.y),node=installation(tile);
 assert.equal(tile.key,241469107);assert.deepEqual([node.x,node.y],[7845180,8346680]);
 assert.equal(a.route,'silver-bus:01');assert.equal(b.route,a.route);assert.equal(a.cycle,b.cycle);
 assert.equal(a.stopped,false);assert.equal(b.stopped,false);
 assert.equal(a.y,8346716);assert.equal(b.y,a.y);assert.equal(b.x-a.x,4.5);
 const hit=overLine(node,{...a,at:(phase-25)*50},{...b,at:phase*50});
 assert.equal(hit?.axis,0);assert.equal(hit?.dir,0);
 const rule=instruction(node,clock.phase(200)*50);
 assert.deepEqual(rule.lights,expected);
 assert.deepEqual(instruction(node,hit.at).lights,expected);
 assert.deepEqual(lights(tile,rule,clock.phase(200)),[palette[expected[0]],palette[expected[0]],palette[expected[1]],palette[expected[1]]]);
 const line=node.x-node.bars[0]-1,body=dx=>({x:line-43+dx,y:a.y,c:1,s:0,halfLength:43,halfWidth:18,level:'surface'});
 const guard=ordinaryApproachGuard(new Map([[tile,{node,...rule}]]));
 assert.equal(guard({route:'h11600/1',axis:0,d:1,bus:false},body(-1),body(1)),mayCross);
 assert.equal(pedestrianRoadPlace(tile,7845070,b.y),'zebra');
 return [line,b.cycle,a.x,b.x];
}
test('real eastbound Silver 1 advances at the same stop bar when its green is absent and when green is available',()=>{
 const [line0,cycle0,x0,y0]=scene(17150,[0,1],false);
 const [line1,cycle1,x1,y1]=scene(69250,[2,0],true);
 assert.equal(line0,line1);assert.equal(line0,7845051);
 assert.deepEqual([cycle0,cycle1],[0,1]);
 assert.ok(Math.abs(x0-x1)<.4&&Math.abs(y0-y1)<.4);
});
test('the unmodified shared timetable advances while a paint-only stop would still be held',()=>{
 const red=17150,atRed=compiledPhysicalBusAt(red,route),node=installation(world.at(atRed.x,atRed.y));
 let green=red;
 while(instruction(node,green*50).lights[0]!==2&&green<red+60_000)green+=25;
 assert.ok(green>red);
 const physical=compiledPhysicalBusAt(green,route);
 assert.ok(Math.hypot(physical.x-atRed.x,physical.y-atRed.y)>4.5,
  'resuming a visual hold from the old deployed phase would jump, not continue from the stop bar');
 assert.equal(atRed.cycle,0);assert.equal(physical.cycle,0,'this defect already occurs without any cycle rollover');
 assert.ok([physical.nextStop,atRed.nextStop].every(Boolean));
 console.log(JSON.stringify({red,green,scheduledBefore:[atRed.x,atRed.y],scheduledAtGreen:[physical.x,physical.y]}));
});