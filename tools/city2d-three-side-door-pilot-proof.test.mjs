import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {localFootwaySpan,parkingBays,pedestrianRoadPlace} from '../site/city2d-streets.js';
import {pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
import {wards,apartment} from '../site/city2d-atlas.js';
import {schools} from '../site/city2d-schools.js';
import {landmarks} from '../site/city2d-institutions.js';
import {routineScene} from '../site/city2d-routine.js';

// Three physically measured ordinary shop/office facades, never a home,
// school, hospital, station, government landmark or special main gate.
const pilots=[
 {id:'road-1096601895',name:'锦田渡口绣坊',city:'明渠市',side:'east',type:'retail',old:[8403990,9476440],
  path:[[8404141,9476348],[8404141,9476286],[8404164,9476286]],axis:'horizontal'},
 {id:'road-277338719',name:'盐浦渔家盐铺',city:'潮田市',side:'west',type:'retail',old:[4844915,2396840],
  path:[[4844759,2396748],[4844758.62,2396724]],axis:'vertical'},
 {id:'road-890730573',name:'潮生公馆',city:'云埠市',side:'north',type:'office',old:[8932356.5,7697160],
  path:[[8932356.5,7696842],[8932356.5,7696836],[8932226.000583362,7696836]],axis:'vertical'},
];

function trace(route,clear){
 return route.every(([x,y],i)=>{
  if(!i)return clear(x,y);
  const [u,v]=route[i-1],n=Math.max(1,Math.ceil(Math.hypot(x-u,y-v)/2));
  for(let k=0;k<=n;k++)if(!clear(u+(x-u)*k/n,v+(y-v)*k/n))return false;
  return true;
 });
}
const walker=p=>({id:p.id,x:p.x,y:p.y,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface'});
const total=path=>path.reduce((n,p,i)=>i?n+Math.hypot(path[i-1][0]-p[0],path[i-1][1]-p[1]):n,0);
test('east/west/north pilots resolve original building IDs at actual interaction range and avoid known static obstacles',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const world=expand(region(simulate(0)),0,()=>{});
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const near=source.match(/^const near=.+;?$/m)?.[0];
 assert.ok(near,'use the existing map interaction proximity test');
 const current=vm.runInNewContext(`(street,x,y)=>{
  const local=()=>street,pois=()=>street;${near};return near()
 }`);
 const protectedIds=new Set([...wards.map((_,k)=>apartment(k).id),...schools.map(s=>s.id),...landmarks.map(s=>s.id)]);
 const observations=[];
 for(const item of pilots){
  const {id,old,path,axis,type,side}=item,[door]=path,foot=path.at(-1),tile=world.at(...old),lot=world.venues.get(id),bays=parkingBays(tile);
  assert.ok(!protectedIds.has(id));
  assert.equal(lot.name,item.name);assert.equal(lot.use,type);
  assert.ok(!tile.avenue&&!tile.lake&&!tile.terminal&&!tile.harbor&&!lot.site&&lot.schoolIndex==null&&!lot.officeCode&&lot.sector==null&&lot.branch==null&&!lot.tower&&!lot.custom);
  assert.deepEqual(tile.stops[id].slice(0,2),old);
  const clear=(x,y)=>world.at(x,y)===tile&&!blocker('street',x,y,world,true)&&
   !tile.footwayRail?.some(f=>!f(x-tile.x,y-tile.y,8))&&pedestrianRoadPlace(tile,x,y)!=='road'&&
   !bays.some(q=>Math.abs(q.x+tile.x-x)<=q.length/2+8&&Math.abs(q.y+tile.y-y)<=30);
  assert.ok(trace(path,clear));
  const u=foot[0]-tile.x,v=foot[1]-tile.y;
  assert.ok([-1,1].some(s=>{const span=localFootwaySpan(tile,axis,axis==='horizontal'?u:v,s,bays);
   const across=axis==='horizontal'?v:u;return span&&across>=span[0]&&across<=span[1]}));
  const moved={...tile.stops,[id]:[...door,...tile.stops[id].slice(2)]};
  assert.equal(current(moved,...door),id);
  for(const [key,p] of Object.entries(moved))if(key!==id)assert.ok(Math.hypot(p[0]-door[0],p[1]-door[1])>=58,'avoid two door interaction circles meeting');
  const [dx,dy]=side==='north'?[1,0]:[0,1];
  const inpoints=[-1,1].map(s=>[door[0]+s*28*dx,door[1]+s*28*dy]).filter(q=>clear(...q));
  assert.ok(inpoints.length>0);
  for(const q of inpoints)assert.equal(current(moved,...q),id);
  assert.notEqual(current(moved,door[0]+30*dx,door[1]+30*dy),id);
  assert.notEqual(current(moved,...old),id);
  assert.equal(world.venues.get(id),lot);
  assert.deepEqual(tile.stops[id].slice(0,2),old,'live map has not been modified');

  const actors=new Set();let blockedSamples=0;
  for(let k=0;k<96;k++){
   const at=1699977600000+k*900000;
   const people=routineScene(world,[tile],'street',[],at);
   for(const p of people)actors.add(p.id);
   const bodies=people.map(walker);
   if(path.slice(1).some((p,i)=>pedestrianVehicleBlocked(bodies,...path[i],...p)))blockedSamples++;
  }
  // A real occupied position remains obstructed by the existing runtime
  // pedestrian contract. This is a deliberate stationary test witness.
  assert.ok(pedestrianVehicleBlocked([walker({id:'isolated-occupancy-witness',x:door[0],y:door[1]})],...foot,...door));
  observations.push({id,side,metres:+(total(path)/24).toFixed(2),actors:actors.size,blockedSamples,samples:96});
 }
 console.log(JSON.stringify(observations));
});
