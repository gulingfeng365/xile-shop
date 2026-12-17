import {test} from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {metro2Link,metro2Name,metro2SampleAtMotion} from '../site/city2d-corridors.js';
import {stops,tramPlatformAnchor} from '../site/city2d-transit.js';
import {compileApricotBus} from '../site/city2d-physical-bus.js';
import {civicFeeder,civicFeederRegistry} from '../site/city2d-apricot-civic-bus.js';
import {civicFeederPhasePolicy} from '../site/city2d-apricot-civic-geometry.js';
import {streetBusStandingPoint} from '../site/city2d-traffic.js';
import {longWalkingConnection} from '../site/city2d-traffic-clock.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {tramTransferWalk} from '../site/city2d-tram-transfer-walk.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const bus=civicFeederRegistry(civicFeederPhasePolicy),short=compileApricotBus(world);
for(let k=0;k<2000&&!bus.settled(world);k++)bus.pump(world,short,3);
assert.ok(bus.compiled(world));
const realTile=s=>s&&world.at(s.i*width,originY(s.j));
const tramAt=name=>tramPlatformAnchor(stops.get(name),realTile(stops.get(name)));
const destinationAt=l=>{
 if(l.mode==='公交'){
  const phase=bus.nextArrival(world,0,l.from),pose=bus.at(world,phase+100);
  return {...streetBusStandingPoint(pose),id:'civic-feeder:hall'};
 }
 const tile=realTile(stops.get(l.from));
 const id='metro-'+tile.key,[x,y]=tile.stops[id]??[];
 return {x,y,id};
};
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const prove=(a,b)=>longWalkingConnection(a,b,{width:world.w,walkable,roadway:(x,y)=>{
 const p=pedestrianRoadPlace(world.at(x,y),x,y);return p==='road'?1:p==='zebra'?.18:0;
}});
const operating=l=>l.mode==='公交'?(l.route===civicFeeder.key&&bus.compiled(world)?.route.stations.map(s=>s.name).join('|')===l.from+'|'+l.to):
 l.route===metro2Name&&metro2Link(l.from,l.to)&&!!metro2SampleAtMotion(1000);
const options={tramAt,destinationAt,operating,prove};
test('杏林书院→社区接驳 and 杏林广场→喜乐2号线 use the two actual open stops and walk all the way',()=>{
 for(const [from,mode,expected,span] of [
  ['杏林书院','公交',[7893780,8350045],[6100,8500]],
  ['杏林广场','地铁',[7894120,8350068],[3400,5500]]
 ]){
  let p=tramAt(from);
  assert.ok(p&&walkable(p.x,p.y));
  const result=tramTransferWalk(from,p,options);
  assert.equal(result.link.mode,mode);
  const {point,distance}=result;
  assert.deepEqual([point.x,point.y],expected);
  assert.ok(distance>=span[0]&&distance<=span[1],distance);
  for(const [x,y] of point.walkingProof.points){
   const steps=Math.max(1,Math.ceil(Math.hypot(x-p.x,y-p.y)/3));
   for(let i=0;i<=steps;i++)assert.ok(walkable(p.x+(x-p.x)*i/steps,p.y+(y-p.y)*i/steps));
   p={x,y};
  }
  assert.deepEqual([p.x,p.y],expected);
 }
});
test('no suggestion when the actual leg is off, the named stop differs, or the walking path is incomplete',()=>{
 const from='杏林书院',p=tramAt(from),same=x=>tramTransferWalk(from,p,{...options,...x});
 assert.equal(same({operating:()=>false}),null);
 assert.equal(same({destinationAt:l=>({...destinationAt(l),id:'stop-generic'})}),null);
 assert.equal(same({prove:()=>({distance:2000,points:[[p.x,p.y]]})}),null);
 assert.equal(tramTransferWalk(from,{x:p.x+30,y:p.y},options),null);
 assert.equal(tramTransferWalk('梧桐园',tramAt('梧桐园'),options),null);
});
