import assert from 'node:assert/strict';
import {test} from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace,roadSignalGround,layout,localFootwaySpan} from '../site/city2d-streets.js';
import {stops} from '../site/city2d-transit.js';
import {compilePhysicalBus,compileApricotBus} from '../site/city2d-physical-bus.js';
import {civicFeeder,civicFeederPhasePolicy} from '../site/city2d-apricot-civic-geometry.js';
import {clockedCivicFeeder,civicFeederAt} from '../site/city2d-apricot-civic-bus.js';
import {streetBusStandingPoint,roadVehicleFootprint,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';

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

test('existing civic bus stands on the north bank but exact metro marker is already in the carriageway',t=>{
 assert.equal(bus.atStop,name);assert.equal(bus.stopped,true);
 assert.deepEqual(start,xy(300,365));assert.ok(legal(...start));
 assert.deepEqual(gate,xy(640,388));assert.equal(road(...gate),'road');
 const result=neighborhoodCanReach();
 assert.ok(result.reachable>100);
 t.diagnostic(JSON.stringify(result));
 // The result is the audited R110 geometry, not a future route requirement.
 assert.equal(result.found,false);
});

test('single northern zebra relocation geometry connects real bus feet to the true metro interaction, without moving the stop or deleting a blocker',()=>{
 // Evidence-only plate for overlay review. This is not passed to runtime.
 const patch={west:342,east:498,north:347,south:366};
 for(let v=patch.north;v<=patch.south;v++)for(let u=patch.west;u<=patch.east;u++)assert.ok(clear(...xy(u,v)));
 const u=localFootwaySpan(tile,'vertical',356,-1),v=localFootwaySpan(tile,'vertical',356,1);
 assert.ok(u[0]<patch.west&&u[1]>=patch.west&&v[0]<=patch.east&&v[1]>patch.east);
 const proposed=(x,y)=>clear(x,y)&&(road(x,y)!=='road'||x>=tile.x+patch.west&&x<=tile.x+patch.east&&y>=tile.y+patch.north&&y<=tile.y+patch.south);
 const destination=xy(655,365),endWalk=[start,xy(342,365),xy(498,365),destination];
 assert.equal(touch(destination),id);
 assert.ok(legal(...destination));
 assert.ok(!swept(start,destination,legal));
 assert.equal(pedestrianRoadPlace(tile,...xy(420,365)),'road');
 const {y:center,bars}=roadSignalGround(tile,layout(tile));
 assert.ok(center-bars[1]<tile.y+patch.north,'existing north stop line lies before the proposed crossing');
 for(let i=1;i<endWalk.length;i++){
  assert.ok(swept(endWalk[i-1],endWalk[i],proposed));
  assert.equal(pedestrianVehicleBlocked([roadVehicleFootprint(bus)],...endWalk[i-1],...endWalk[i]),false);
 }
 assert.equal(proposed(...xy(420,367)),false);
 assert.equal(proposed(...gate),false);
});
