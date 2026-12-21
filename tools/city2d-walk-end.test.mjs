import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {longWalkingConnection} from '../site/city2d-traffic-clock.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {createPathBudget} from '../site/city2d-path-budget.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const target=[7844220,8347161],point={x:target[0],y:target[1]};
const walkable=(x,y)=>!blocker('street',x,y,world,true);
function clear(x,y,u,v){
 const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)*2));
 for(let i=1;i<=n;i++)if(!walkable(x+(u-x)*i/n,y+(v-y)*i/n))return false;
 return true;
}
const starts=[...world.tiles.values()].flatMap(t=>Object.values(t.stops??{}))
 .filter(([x,y])=>Math.hypot(x-point.x,y-point.y)<1250&&walkable(x,y)&&!clear(x,y,...target));

test('University Road sign has a clear approach despite its pole blocking the closest grid node',()=>{
 assert.deepEqual(world.at(...target).stops.stop1.slice(0,2),target);
 assert.ok(walkable(...target)&&walkable(7844208,8347152));
 assert.equal(clear(7844208,8347152,...target),false);
 assert.equal(starts.length,16);
 for(const cell of [24,48]){
  const path=findFootPath(streetStops.home,target,{width:world.w,cell,maxNodes:900,passable:walkable,edgePassable:clear});
  assert.ok(path.length&&clear(...path.at(-1),...target));
 }
});
for(const [x,y,name] of starts)test('verified final walk from '+name+' '+x+','+y,()=>{
 const proof=longWalkingConnection({x,y},point,{width:world.w,walkable,budget:createPathBudget({sliceMs:1000})});
 assert.ok(proof);
 let prev=[x,y],total=0;
 for(const q of proof.points){
  assert.ok(clear(...prev,...q));
  total+=Math.hypot(q[0]-prev[0],q[1]-prev[1]);prev=q;
 }
 assert.deepEqual(prev,target);
 assert.ok(Math.abs(total-proof.distance)<1e-6);
});
test('no substitute for a sealed, missing or over-budget endpoint',()=>{
 const from={x:streetStops.home[0],y:streetStops.home[1]};
 for(const radius of [0,2]){
  const restricted=(x,y)=>walkable(x,y)&&Math.hypot(x-point.x,y-point.y)>radius;
  assert.equal(longWalkingConnection(from,point,{width:world.w,walkable:restricted}),null);
 }
 assert.equal(longWalkingConnection(from,point,{width:world.w,walkable,spend:()=>false}),null);
 const isolated=(x,y)=>walkable(x,y)&&(!(Math.hypot(x-point.x,y-point.y)<10)||x===point.x&&y===point.y);
 assert.equal(longWalkingConnection(from,point,{width:world.w,walkable:isolated}),null);
});

test('bounded search verifies chosen edges while skipping unused open-frontier sweeps',()=>{
 let calls=0;
 for(const [x,y] of starts){
  const proof=longWalkingConnection({x,y},point,{width:world.w,
   walkable:(u,v)=>{calls++;return walkable(u,v)},budget:createPathBudget({sliceMs:1000,maxProbes:7000})});
  assert.ok(proof);
 }
 // R233 spent 22,206 static terrain reads on these same 16 verified walks.
 assert.ok(calls<=18000,'terrain reads: '+calls);
});

test('a blocked lazy edge never claims the destination or excludes a valid alternate parent',()=>{
 const search=(blocked,options={})=>findFootPath([0,10],[20,10],{
  width:30,cell:10,lazySweep:true,maxNodes:100,
  passable:(x,y)=>x>=0&&x<=20&&y>=0&&y<=20,
  edgePassable:(x,y,u,v)=>!blocked(x,y,u,v),...options
 });
 const barrier=(x,y,u,v)=>y===10&&v===10&&x===10&&u===20;
 const around=search(barrier);
 assert.deepEqual(around.at(-1),[20,10]);
 assert.ok(around.length>=5);
 for(let i=1;i<around.length;i++)assert.equal(barrier(...around[i-1],...around[i]),false);
 assert.deepEqual(search((x,y,u,v)=>u===20&&v===10),[]);
 assert.deepEqual(search(()=>false,{maxNodes:1}),[]);
 assert.deepEqual(search(()=>false,{deadline:-1}),[]);
});

import {readFileSync} from 'node:fs';
import {rail,express} from '../site/city2d-corridors.js';
import {arterialHalf} from '../site/city2d-network.js';
import {pedestrianVehicleBlocked,roadVehicleFootprint} from '../site/city2d-traffic.js';

const streetSource=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function section(start,end){
 const i=streetSource.indexOf(start),j=streetSource.indexOf(end,i);
 assert.ok(i>=0&&j>i);
 return streetSource.slice(i,j);
}
const tunnelBody=new Function('world','arterialHalf','rail','express','roadVehicleFootprint',
 section('function inTunnel(','function clearRoad(')+section('function localRoadBody(','function drivenStreetStyle(')+'return localRoadBody;'
)({at:()=>({x:0,y:0,network:{tunnel:true}})},arterialHalf,rail,express,roadVehicleFootprint);
const occupied=new Function('roadBodies',section('const occupied=(i,j)=>roadBodies.some','const passable=(i,j)=>walkable')+'return occupied;');
const below=tunnelBody({x:420,y:rail.mid,angle:Math.PI/2,shape:'sedan'});
const above=tunnelBody({x:420,y:rail.mid,angle:0,shape:'sedan'});
for(const d of [-1,1])test('street walker crosses only the projected underground lane '+d,()=>{
 assert.equal(below.level,'underpass');
 assert.equal(above.level,'surface');
 const blocked=bodies=>pedestrianVehicleBlocked(bodies,420-80*d,rail.mid,420+80*d,rail.mid);
 assert.equal(blocked([below]),false);
 for(const same of [above,{...above,level:undefined}])assert.ok(blocked([below,same]));
});
test('point search respects surface occupancy directly over a tunnel',()=>{
 assert.equal(occupied([below])(420,rail.mid),false);
 assert.ok(occupied([below,above])(420,rail.mid));
 assert.ok(occupied([{...above,level:undefined}])(420,rail.mid));
});
