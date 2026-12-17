import assert from 'node:assert/strict';
import test from 'node:test';
import {national} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {interlinedCityBus,qingheSpecs} from '../site/city2d-interlined-bus.js';
import {officialTransitPresentation} from '../site/city2d-transit.js';
const scope={x:7950000,y:8364449};
function prepare(){
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});return w;
}

test('bounded certificate work cannot list a bus before full current-map validation',()=>{
 if(!national)return;
 let timer=0,count=0,revision=0;
 const world={busGroundRevision:()=>revision};
 const g=interlinedCityBus({specs:qingheSpecs.slice(0,2),now:()=>++timer,work:function*(w,s){
  for(let i=0;i<8;i++){count++;yield}
  // Minimal synchronous sampler compatible with real route records.
  const p={x:100,y:100,angle:0,length:0,travel:0};
  return {key:s.key,name:s.name,color:s.color,stations:[{name:s.stops[0].name},{name:s.stops[1].name}],
   cycleMs:20000,legs:[{poses:[p],travel:1000},{poses:[p],travel:1000}]}
 }});
 assert.equal(g.services(world).length,0);
 assert.equal(g.pump(world,{x:0,y:0}),0);
 assert.equal(g.pump(world,{...scope,budgetMs:3,maxSteps:50}),3);
 assert.equal(count,3);assert.equal(g.services(world).length,0);
 while(g.state(world,scope.x,scope.y)==='validating')g.pump(world,{...scope,budgetMs:100,maxSteps:6});
 assert.equal(g.services(world).length,4);
 revision++;assert.equal(g.services(world).length,0);
 assert.equal(g.at(world,0),null);
});

test('all eight Qinghe lines use one continuous real-size bus; terminal admission and arrival are exact',()=>{
 if(!national)return;
 const world=prepare(),g=interlinedCityBus();
 let slices=0;const timings=[];
 while(g.state(world,scope.x,scope.y)==='validating'){
  const start=performance.now();
  assert.ok(g.pump(world,{...scope,maxSteps:256})<=256);
  timings.push(performance.now()-start);
  assert.ok(++slices<3000)
 }
 assert.equal(g.state(world,scope.x,scope.y),'operating');
 const served=g.services(world);
 assert.equal(served.length,16);
 assert.equal(new Set(served.map(q=>q.line.route)).size,8);
 assert.ok(served.every(q=>/^清河北苑 [1-8] 路$/.test(q.line.name)));
 assert.equal(officialTransitPresentation([],q=>served.some(s=>s.from===q.from&&s.to===q.to&&s.line.route===q.line.route),served).operating.length,16);
 let time=0;
 for(const spec of qingheSpecs){
  const route=compilePhysicalBus(world,spec);
  const depart=g.at(world,time+.01,spec.key),middle=g.at(world,time+10000,spec.key);
  assert.ok(depart&&middle);
  assert.equal(depart.atStop,spec.stops[0].name);
  assert.equal(middle.atStop,null);
  assert.equal(depart.vehicleId,middle.vehicleId);
  const arrival=time+9000+route.legs[0].travel,physical=g.at(world,arrival+.01,spec.key);
  assert.equal(physical.atStop,spec.stops[1].name);
  assert.equal(physical.footX,route.stations[1].footX);
  assert.equal(physical.footY,route.stations[1].footY);
  assert.equal(g.nextArrival(world,time+.01,spec.key,physical.atStop),arrival);
  const proof={key:spec.key,arrivalPhase:physical.arrivalPhase,serviceRevision:physical.groundRevision,to:spec.stops[0].name};
  assert.equal(g.arrived(world,arrival,proof),null);
  const a=g.at(world,time+route.cycleMs-.01),b=g.at(world,time+route.cycleMs+.01);
  assert.equal(a.vehicleId,b.vehicleId);
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<.01, 'shared bus stays physically at the common hub between services');
  assert.deepEqual(g.arrived(world,time+route.cycleMs+.01,proof),{x:depart.footX,y:depart.footY});
  time+=route.cycleMs
 }
 assert.equal(g.at(world,time+.01).route,qingheSpecs[0].key);
 assert.ok(time>700000);
 timings.sort((a,b)=>a-b);
 const sample=q=>Number(timings[Math.min(timings.length-1,Math.floor(q*timings.length))].toFixed(2));
 console.log(JSON.stringify({slices,p50SliceMs:sample(.50),p95SliceMs:sample(.95),p99SliceMs:sample(.99),maxSliceMs:sample(1),cycleSeconds:Math.round(time/1000)}))
});
