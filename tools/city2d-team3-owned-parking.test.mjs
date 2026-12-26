import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {address} from '../site/city2d-jobs.js';
import {fleet} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';
import {clearDriveHull,disembarkPoint,openParkingGround,parkingBodies,parkingClearances,parkingDriveway,
 parkingSpaceFree,vehicleDoor} from '../site/city2d-drive-ground.js';
import {occupiedLanding,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {COMBAT_VEHICLE_IDS,combatVehicleFleetIndex} from '../site/city2d-combat-vehicles.js';
import {chooseCombatVehicleBay,occupiesThroughLane} from '../site/city2d-combat-parking.js';
import {onLocalFootway,onRoad} from '../site/city2d-streets.js';
assert.equal(process.env.CITY_NATIONAL,'1');

test('a parked vehicle reserves the real heading on both axes, with no overlap at right angles',()=>{
 const a={x:300,y:320,heading:Math.PI/2,halfLength:76,halfWidth:27,key:'a'};
 const b={x:322,y:410,heading:0,key:'b'};
 const bodies=parkingBodies([a]);
 assert.equal(parkingSpaceFree(b,[57,20],bodies),false);
 assert.equal(parkingSpaceFree({...b,y:440},[57,20],bodies),true);
 assert.equal(parkingSpaceFree({...b,x:600,key:'a'},[57,20],bodies),false);
 assert.equal(parkingSpaceFree({...b,x:600},[57,20],parkingBodies([{...a,heading:undefined}])),false);
 assert.equal(parkingBodies([null]),null);
});

test('no off-road bay over paving, a lamp base, a doorway or the next tile',()=>{
 const tile={key:1,x:0,y:0,dy:160,boxes:[],stops:{}};
 const free=()=>openParkingGround(tile,240,150,48,23);
 assert.equal(free(),true);
 assert.equal(openParkingGround(tile,220,329,48,23),false);
 assert.equal(openParkingGround(tile,220,703,48,23),false);
 tile.streetLights=[{base:[280,133,6,8]}];assert.equal(free(),false);
 tile.streetLights=[];tile.stops.house=[281,114,'门'];assert.equal(free(),false);
});

test('a tree between two free endpoints and a later cross-parked car cannot seal a driveway',()=>{
 const tile={key:123,x:0,y:0,dy:160,boxes:[],stops:{}};
 const world={at:()=>tile,w:840,h:720,top:0};
 const spot={x:116,y:120,heading:0,key:'a',halfLength:45,halfWidth:18};
 const route=()=>parkingDriveway(world,tile,116,120,false,[45,18],[]);
 const {access,heading}=route();
 assert.equal(heading,0);assert.ok(onRoad(tile,access.x,access.y));
 tile.boxes=[[220,108,14,14]];
 assert.ok(clearDriveHull(world,[45,18],116,120,0));
 assert.ok(clearDriveHull(world,[45,18],access.x,access.y,0));
 assert.equal(route(),null);
 tile.boxes=[];
 const bodies=parkingBodies([spot]),keep=parkingClearances(world,bodies);
 const crossing={key:'b',x:241,y:138,heading:Math.PI/2};
 assert.ok(parkingSpaceFree(crossing,[50,18],bodies));
 assert.equal(parkingSpaceFree(crossing,[50,18],keep),false);
 assert.ok(parkingSpaceFree({...crossing,y:240},[50,18],keep));
});

test('a driver exits beyond the actual side panel or remains inside if both doors are unsafe',()=>{
 const p={x:200,y:200,heading:Math.PI/2},model=[85,29];
 const land=(bodies,walk=()=>true)=>disembarkPoint(p,model,walk,bodies);
 const point=land([]);
 assert.ok(point.x<200-29-8);
 const b={...point,c:1,s:0,halfLength:10,halfWidth:8};
 const other=land([b]);
 assert.ok(other.x>200+29+8);
 assert.equal(land([b],x=>x<200),null);
 assert.equal(land([b,{...b,x:other.x}]),null);
 assert.equal(land([{...b,level:'underpass'}]).x,point.x);
});

const source=readFileSync(new URL('../site/city2d-combat-parking.js',import.meta.url),'utf8');
const integrated={skip:!source.includes('parkingGroundProbe')&&'apply tools/city2d-team3-owned-bays.patch in an isolated copy'};
test('six full-sized vehicle models parked together at each of 63 city depots without deleting ground fixtures',integrated,()=>{
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});world.syncSites({});
 const saved=new Map(),at=world.at;
 world.at=(x,y)=>{
  const tile=at(x,y);
  if(tile&&!saved.has(tile))saved.set(tile,JSON.stringify([tile.boxes,tile.trees]));
  return tile;
 };
 let checked=0,exits=0;
 for(let city=0;city<63;city++){
  const a=address(city,8),depot=world.at(a.i*width,originY(a.j));
  const [x,y]=depot.stops[a.id],reserved=[],picks=[];
  for(const id of COMBAT_VEHICLE_IDS){
   const index=combatVehicleFleetIndex(id),model=models[fleet[index][4]];
   const pick=chooseCombatVehicleBay(world,{city,id,model:index},{reserved,origin:{x,y}});
   assert.ok(pick.ok,city+' '+id+' '+pick.reason);
   const {pickup:p,reservedFootprint:q}=pick;
   assert.ok(clearDriveHull(world,model,p.x,p.y,p.heading));
   assert.equal(occupiesThroughLane(world,p,model),false);
   const [body]=parkingBodies([q]);
   const occupied=parkingBodies(reserved);
   assert.ok(occupied.every(b=>!stationaryRoadOverlap(b,body)));
   const tile=world.at(p.x,p.y);
   for(const i of [-model[0],0,model[0]])for(const j of [-model[1],0,model[1]])
    assert.equal(onLocalFootway(tile,p.x+i*body.c-j*body.s,p.y+i*body.s+j*body.c),false);
   assert.ok(p.door&&vehicleDoor(p,p.door.x,p.door.y,{halfWidth:model[1],
    walkable:(u,v)=>!blocker('street',u,v,world,true)&&!occupiedLanding(occupied,u,v),
    clear:(u,v,a)=>clearDriveHull(world,model,u,v,a)}));
   const rerun=chooseCombatVehicleBay(world,{city,id,model:index},{reserved,persisted:p,origin:{x,y}});
   assert.ok(rerun.ok);assert.deepEqual(rerun.reservedFootprint,q);
   const blocked=chooseCombatVehicleBay(world,{city,id,model:index},{reserved:[{...q,key:'occupied'}],persisted:p,origin:{x,y}});
   assert.deepEqual(blocked,{ok:false,reason:'parked-bay-blocked'});
   reserved.push(q);picks.push({p,q,model});checked++;
  }
  // Repeat after the last arrival. An earlier car needs both the original
  // door and the full exit, not just an empty rectangle at allocation time.
  for(const {p,q,model} of picks){
   const others=parkingBodies(reserved.filter(r=>r!==q));
   assert.ok(vehicleDoor(p,p.door.x,p.door.y,{halfWidth:model[1],
    walkable:(u,v)=>!blocker('street',u,v,world,true)&&!occupiedLanding(others,u,v),
    clear:(u,v,a)=>clearDriveHull(world,model,u,v,a)}));
   if(!q.key.startsWith('lot:'))continue;
   const {access}=p;
   assert.ok(access&&onRoad(world.at(access.x,access.y),access.x,access.y));
   const length=Math.hypot(access.x-p.x,access.y-p.y),n=Math.ceil(length/2);
   assert.ok(length>=24);
   for(let i=0;i<=n;i++){
    const u=p.x+length*Math.cos(p.heading)*i/n,v=p.y+length*Math.sin(p.heading)*i/n;
    assert.ok(clearDriveHull(world,model,u,v,p.heading));
    assert.ok(parkingSpaceFree({x:u,y:v,heading:p.heading},model,others));
    if(i===n)assert.ok(Math.hypot(u-access.x,v-access.y)<1e-6);
   }
   exits++;
  }
 }
 assert.ok(checked>=378);
 for(const [tile,snapshot] of saved)assert.equal(JSON.stringify([tile.boxes,tile.trees]),snapshot);
 console.log({checked,exits,unchangedTiles:saved.size});
});
