import assert from 'node:assert/strict';
import {test} from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {ordinaryRail,ordinaryRailGate,terminals} from '../site/city2d-hubs.js';
import {flightGate} from '../site/city2d-aviation.js';
import {metro2Gate,stations} from '../site/city2d-corridors.js';
import {federalAvenueBus} from '../site/city2d-federal-bus.js';
import {compilePhysicalBus,compiledPhysicalBusAt,resolveSurveyedBusCurb} from '../site/city2d-physical-bus.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {tramPlatformAnchor} from '../site/city2d-transit.js';

assert.equal(process.env.CITY_NATIONAL,'1');
function map(){
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});return w;
}
const tileAt=(w,s)=>w.at(s.i*width,originY(s.j));
const foot=(w,room)=> (x,y)=>!blocker(room,x,y,w,true);
function footPath(w,start,destination,passable){
 const clear=(a,b,u,v)=>{
  const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
  for(let i=0;i<=n;i++)if(!passable(a+(u-a)*i/n,b+(v-b)*i/n))return false;
  return true;
 };
 const path=findFootPath(start,destination,{width:w.w,maxNodes:15000,passable,edgePassable:clear});
 if(!path.length||!clear(...path.at(-1),...destination))return [];
 path.forEach((p,i)=>assert.ok(clear(...(path[i-1]??start),...p)));
 return path;
}

test('R110 national public terminal audit: expose facade bias, reachable external doors, and separate internal gates',t=>{
 const w=map(),result={};
 const names=new Set(terminals.map(s=>s.name));
 assert.equal(names.size,terminals.length);
 for(const s of terminals){
  const tile=tileAt(w,s), id='metro-'+tile.key, lot=tile.lots[s.slot],door=tile.stops[id];
  assert.equal(tile.terminal.name,s.name);
  assert.equal(lot.plotId,id);
  assert.equal(door[2],s.name);
  const [u,v]=[door[0]-tile.x,door[1]-tile.y];
  const south=u===lot.u&&v===lot.v+30;
  const totals=result[s.mode]??={total:0,south:0};
  totals.total++;if(south)totals.south++;
  assert.ok(foot(w,'street')(...door),s.name);
  const sign=tile.stops['stop'+tile.key].slice(0,2);
  // Route from the generic street sign is static, NOT proof of live bus service or safe street markings.
  assert.ok(footPath(w,sign,door.slice(0,2),foot(w,'street')).length,s.name);
  const room=id+':1',gate=s.mode==='航空'?flightGate:metro2Gate;
  assert.ok(footPath(w,[420,470],[gate.x,gate.y],foot(w,room)).length,s.name);
  if(ordinaryRail.path.includes(s.name)){
   assert.notDeepEqual([gate.x,gate.y],[ordinaryRailGate.x,ordinaryRailGate.y]);
   assert.ok(footPath(w,[420,470],[ordinaryRailGate.x,ordinaryRailGate.y],foot(w,room)).length,s.name);
  }
 }
 assert.equal(result['高铁'].total,10);
 assert.equal(result['航空'].total,20);
 // Report, don't lock the undesired all-south design into a forward invariant.
 t.diagnostic(JSON.stringify(result));
});

test('physical West Station bus stop is not its generic sign; a standalone facade move invalidates the existing curb certificate',()=>{
 const w=map(),stop=federalAvenueBus.stops.find(s=>s.name==='喜乐西站公交站'),tile=tileAt(w,stop),id='metro-'+tile.key;
 const door=tile.stops[id],p=resolveSurveyedBusCurb(w,stop,tile),compiled=compilePhysicalBus(w,federalAvenueBus);
 const bus=compiledPhysicalBusAt(9001+compiled.legs[0].travel,compiled);
 assert.equal(bus.atStop,stop.name);assert.equal(bus.stopped,true);
 assert.deepEqual([bus.footX,bus.footY],[p.x,p.y]);assert.notDeepEqual([bus.doorX,bus.doorY],[p.x,p.y]);
 assert.notDeepEqual([p.x,p.y],tile.stops['stop'+tile.key].slice(0,2));
 const sidewalk=(x,y)=>foot(w,'street')(x,y)&&!pedestrianRoadPlace(w.at(x,y),x,y);
 assert.ok(footPath(w,[p.x,p.y],door.slice(0,2),sidewalk).length);
 assert.ok(footPath(w,door.slice(0,2),[p.x,p.y],sidewalk).length);
 const lot=tile.lots[tile.terminal.slot],east=[tile.x+lot.u+lot.w/2+30,tile.y+lot.v-lot.footprint/2];
 assert.ok(sidewalk(...east));
 // Isolated topology probe only. Restore the canonical door, do not move a real station.
 try{
  tile.stops[id]=[...east,...door.slice(2)];
  assert.equal(resolveSurveyedBusCurb(w,stop,tile),null);
 }finally{tile.stops[id]=door}
 assert.deepEqual(resolveSurveyedBusCurb(w,stop,tile),p);
});

test('Xinglin T1 pedestrian anchor is neither the local underground entrance nor the bus sign',()=>{
 const w=map(),station=stations.find(s=>s.name==='杏林书院'),tile=tileAt(w,station);
 const anchor=tramPlatformAnchor(station,tile);
 assert.ok(anchor&&foot(w,'street')(anchor.x,anchor.y));
 const point=[anchor.x,anchor.y];
 assert.deepEqual(point,tile.stops[anchor.id].slice(0,2));
 for(const type of ['metro-','stop'])assert.notDeepEqual(point,tile.stops[type+tile.key].slice(0,2));
 assert.equal(tramPlatformAnchor({...station,name:'不是该站'},tile),null);
});
