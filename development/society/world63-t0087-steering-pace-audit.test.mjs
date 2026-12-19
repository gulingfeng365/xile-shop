import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {clearDriveHull,driveSurface} from '../../site/city2d-drive-ground.js';
import {models} from '../../site/city2d-vehicles.js';
import {fleet,fleetPlate} from '../../site/city2d-fleet.js';
import {kmh} from '../../site/city2d-grid.js';
import {drive,motorway,verifiedRoadMouth} from '../../site/city2d-highway.js';
import {readFileSync} from 'node:fs';
const controls=readFileSync(new URL('../../site/city2d-journey-guide.js',import.meta.url),'utf8');
const inputFn=controls.match(/export const streetMovementInput=([\s\S]*?\n\]);/)?.[1];
assert.ok(inputFn);
const streetMovementInput=new Function('return ('+inputFn+')')();

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const title=activeDepotTitle({now:15000,me:{caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000}}},()=>true);
const [name,top,accel,,style]=fleet[title.model];
const x=7894119.913,y=8349506.093;
const route=()=>motorway(x,y,1,{surveyOnly:true});
const proto=route();
assert.equal(proto.steps[0].id,'T0087');
const mouthPos=proto.point(680,proto.side);
const clear=(from,to)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/4));
 for(let i=0;i<=n;i++){
  const u=from.x+(to.x-from.x)*i/n,v=from.y+(to.y-from.y)*i/n;
  if(driveSurface(world.at(u,v),u,v)!=='paved'||!clearDriveHull(world,models[style],u,v,to.heading))return false;
 }
 return true;
};
const mouth=verifiedRoadMouth(proto,{...mouthPos},clear);
assert.equal(mouth.state,'ready');assert.equal(mouth.at,680);
assert.equal(verifiedRoadMouth(proto,{...mouthPos,x:mouthPos.x-100},clear).state,'before-entry');

const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)));
const span=330;
let straight=null,curve=null,greatest=0;
for(let at=1600;at<proto.length-1200;at+=170){
 const points=[at,at+165,at+330,at+495].map(d=>proto.point(d,90));
 if(points.some(q=>q.edge.id!=='T0087'||q.edge.level!==points[0].edge.level))continue;
 const bend=turn(points[0].heading,points[3].heading);
 if(straight===null&&bend<1e-9)straight=at;
 if(bend>greatest&&bend<.24){greatest=bend;curve=at}
}
assert.ok(straight!==null&&curve!==null,'actual surveyed straight and curve on the same named road');
const trace=(at,input,{cruise=false,side=85,ticks=30}={})=>{
 const q=route();Object.assign(q,{at,side,cruise,speed:top});
 const [u,v]=streetMovementInput(input,new Set());
 let sum=0;const init=q.at;for(let i=0;i<ticks;i++){
  const step=drive(q,1/60,v<-.12,Math.max(-1,Math.min(1,u)),v>.26,false,top,accel);
  assert.equal(step.edge.id,'T0087');
  sum+=step.delta;
 }
 assert.ok(Math.abs(sum-(q.at-init))<1e-8);
 return {at,delta:sum,side:q.side,speed:q.speed,kmh:kmh(q.speed),level:q.point(q.at).edge.level};
};

test('same stock title and steering do not reduce longitudinal distance on straight and curving T0087',t=>{
 assert.equal(name,'海蓝轿车');
 for(const at of [straight,curve]){
  const forward=trace(at,[0,-.75]),steer=trace(at,[.4,-.75]);
  assert.equal(forward.delta,span);assert.equal(steer.delta,span);
  assert.equal(steer.speed,top);assert.equal(steer.kmh,99);
  assert.ok(Math.abs(steer.side-119.32)<1e-8);
  t.diagnostic(JSON.stringify({p:[proto.point(at).x,proto.point(at).y],forward,steer,bend:turn(proto.point(at).heading,proto.point(at+495).heading)}));
 }
});
test('pure lateral input releases gas, cruise is distinct; original far-lane clamp does not reduce speed',()=>{
 const from=curve;
 assert.ok(trace(from,[.4,0]).speed<top,'horizontal input by itself does not command forward acceleration');
 assert.equal(trace(from,[.4,0],{cruise:true}).speed,top);
 const level=proto.point(from).edge.level;
 const cap=(level>=3?3:level===2?2:1)*78-8;
 const late=trace(from,[1,-.75],{side:cap-2,ticks:24});
 assert.equal(late.speed,top);
 assert.equal(late.side,cap);
});
