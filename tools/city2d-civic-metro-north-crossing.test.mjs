import assert from 'node:assert/strict';
import {test} from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace,roadSignalGround,streetSurface,civicNorthCrossing} from '../site/city2d-streets.js';
import {stops} from '../site/city2d-transit.js';
import {compilePhysicalBus,compileApricotBus} from '../site/city2d-physical-bus.js';
import {civicFeeder,civicFeederPhasePolicy} from '../site/city2d-apricot-civic-geometry.js';
import {clockedCivicFeeder,civicFeederAt} from '../site/city2d-apricot-civic-bus.js';
import {streetBusStandingPoint,roadVehicleFootprint,pedestrianVehicleBlocked,ordinaryApproachGuard} from '../site/city2d-traffic.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const name='喜乐市政厅',s=stops.get(name),tile=world.at(s.i*width,originY(s.j));
const id='metro-'+tile.key,gate=tile.stops[id].slice(0,2);
const line=clockedCivicFeeder(compileApricotBus(world),compilePhysicalBus(world,civicFeeder),civicFeederPhasePolicy);
const bus=civicFeederAt(line.hold+100,line),stand=streetBusStandingPoint(bus),start=[stand.x,stand.y];
const xy=(u,v)=>[tile.x+u,tile.y+v];
const touch=([x,y])=>Object.keys(tile.stops).find(k=>Math.hypot(x-tile.stops[k][0],y-tile.stops[k][1])<29);
const road=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
const clear=(x,y)=>!blocker('street',x,y,world,true);
const legal=(x,y)=>clear(x,y)&&road(x,y)!=='road';
function swept(a,b,allowed){
 const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));
 for(let i=0;i<=n;i++)if(!allowed(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n))return false;
 return true;
}

// Bounded surrounding district scan, including all other corners of this
// junction and the adjacent eight blocks. No interior/rail shortcut.
function neighborhoodCanReach(){
 const left=tile.x-width,right=tile.x+2*width,top=originY(s.j-1),bottom=originY(s.j+2),step=4;
 const q=[],visited=new Set();
 const push=(x,y,from)=>{
  if(x<left||x>=right||y<top||y>=bottom)return;
  const key=(x-left)+(y-top)*(right-left);
  if(visited.has(key)||!swept(from,[x,y],legal))return;
  visited.add(key);q.push([x,y]);
 };
 for(let x=Math.floor(start[0]/step)*step-4;x<=start[0]+6;x+=step)
  for(let y=Math.floor(start[1]/step)*step-4;y<=start[1]+6;y+=step)push(x,y,start);
 for(let i=0;i<q.length;i++){
  const point=q[i],[x,y]=point;
  if(world.at(x,y)===tile&&touch(point)===id)return {found:true,reachable:q.length};
  for(const [dx,dy] of [[step,0],[-step,0],[0,step],[0,-step]])push(x+dx,y+dy,point);
 }
 return {found:false,reachable:q.length};
}

import {installation,overLine} from '../site/city2d-junction.js';

test('north-side turn from the doors of the real stopping bus reaches the actual metro interaction over the painted crossing',()=>{
 assert.equal(bus.atStop,name);assert.equal(bus.stopped,true);
 assert.deepEqual(start,xy(300,365));assert.ok(legal(...start));
 assert.deepEqual(gate,xy(640,388));assert.equal(road(...gate),'road');
 const north=civicNorthCrossing(tile);
 assert.ok(north);
 assert.deepEqual([north.west,north.east,north.north,north.south],[342,498,347,366]);
 assert.equal(road(...xy(420,334)),'road');
 assert.equal(road(...xy(420,546)),'zebra');
 assert.equal(road(...xy(420,367)),'road');
 assert.equal(touch(xy(655,365)),id);
 for(const [a,b] of [[start,xy(342,365)],[xy(342,365),xy(498,365)],[xy(498,365),xy(655,365)]]){
  assert.ok(swept(a,b,legal));
  assert.equal(pedestrianVehicleBlocked([roadVehicleFootprint(bus)],...a,...b),false);
 }
 assert.ok(neighborhoodCanReach().found);
});

test('only the Civic Hall north marking changes, and traffic enforcement shares the exact painted stop bar',()=>{
 const rects=[],lines=[];
 let begin,last;
 const ctx=new Proxy({},{
  get(o,k){
   if(k in o)return o[k];
   return ({beginPath(){begin=last=null},roundRect(...v){rects.push(v)},
    moveTo(x,y){begin=[x,y]},lineTo(x,y){last=[x,y]},stroke(){if(begin&&last)lines.push([begin,last])}})[k]??(()=>{});
  }
 });
 streetSurface(ctx,tile);
 const north=civicNorthCrossing(tile),node=installation(tile);
 const stripes=rects.filter(([x,y,w,h])=>x>=north.west&&x+w<=north.east&&y===north.north&&h===north.south-north.north);
 assert.equal(stripes.length,16);
 assert.ok(stripes.every(([x,y,w,h])=>road(...xy(x+w/2,y+h/2))==='zebra'));
 assert.ok(!rects.some(([x,y,w,h])=>x===352&&y===322&&w===6.3&&h===24));
 assert.ok(rects.some(([x,y,w,h])=>x===352&&y===534&&w===6.3&&h===24));
 const y=node.y-node.bars[1],localBar=y-tile.y;
 assert.ok(lines.some(([a,b])=>a[0]===417&&a[1]===localBar&&b[0]===351&&b[1]===localBar));
 assert.equal(localBar,north.north-north.stopSetback);
 assert.equal(localBar,312);
 const vehicle={route:'v1/civic/1',axis:1,d:1,angle:Math.PI/2,x:node.x-36,style:'sedan'};
 const body=roadVehicleFootprint({...vehicle,y});
 const hullAt=front=>({...body,y:front-body.halfLength});
 const attempt=[hullAt(y-14),hullAt(y+15)];
 assert.equal(ordinaryApproachGuard(new Map([[node.key,{node,lights:[2,0]}]]))(vehicle,...attempt),false);
 assert.equal(ordinaryApproachGuard(new Map([[node.key,{node,lights:[2,2]}]]))(vehicle,...attempt),true);
 assert.equal(overLine(node,{x:vehicle.x,y:y-1,at:0},{x:vehicle.x,y:y+6,at:20}).y,y);
 const other=world.at(tile.x+width,tile.y);
 assert.equal(civicNorthCrossing(other),null);
 assert.equal(civicNorthCrossing({...tile,network:{closed:1}}),null);
 assert.equal(civicNorthCrossing({...tile,stops:{}}),null);
 assert.equal(roadSignalGround(other).bars[1],128);
});

test('combined road preserves Civic local y312 with compact, sedan, SUV and coach front hulls',()=>{
 const node=installation(tile),line=node.y-node.bars[1];
 assert.equal(line-tile.y,312);
 for(const style of ['compact','sedan','suv','v-coach']){
  const vehicle={route:'v1/civic/1',axis:1,d:1,angle:Math.PI/2,x:node.x-36,style};
  const body=roadVehicleFootprint({...vehicle,y:line});
  assert.ok(Number.isFinite(body?.halfLength)&&body.halfLength>0);
  const hullAt=front=>({...body,y:front-body.halfLength});
  const from=hullAt(line-14),to=hullAt(line+15);
  assert.equal(ordinaryApproachGuard(new Map([[node.key,{node,lights:[2,0]}]]))(vehicle,from,to),false);
  assert.equal(ordinaryApproachGuard(new Map([[node.key,{node,lights:[2,2]}]]))(vehicle,from,to),true);
 }
});
