import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {arterialHalf} from '../../site/city2d-network.js';
import {rail,express} from '../../site/city2d-corridors.js';
import {onRoad,followLane} from '../../site/city2d-streets.js';
import {clearDriveHull,easingDriveHull,driveSurface,sweptDriveGround,streetDriveBoxes,approachDriveFixture} from '../../site/city2d-drive-ground.js';
import {roadVehicleContact,roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {models} from '../../site/city2d-vehicles.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {fleetPlate} from '../../site/city2d-fleet.js';

const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const before="      const [dx,dy]=!world63OwnerPlay||driveSurface(road,x,y)==='paved'\n       ?followLane(road,x-road.x,y-road.y,stepX,stepY):[stepX,stepY];\n      const nx=x+dx,ny=y+dy;\n      const hullAngle=world63OwnerPlay?heading+laneYaw:heading;\n      if(!clearRoad(nx,ny,hullAngle,false,world63OwnerPlay,hullAngle)){",after="      let [dx,dy]=!world63OwnerPlay||driveSurface(road,x,y)==='paved'\n       ?followLane(road,x-road.x,y-road.y,stepX,stepY):[stepX,stepY];\n      let nx=x+dx,ny=y+dy;\n      const hullAngle=world63OwnerPlay?heading+laneYaw:heading;\n      let clear=clearRoad(nx,ny,hullAngle,false,world63OwnerPlay,hullAngle);\n      // A taper's lane assist must not turn a valid manual input into a\n      // false curb stop. Retry only that same short, fully swept input;\n      // the existing moving-vehicle/pedestrian contact check still applies.\n      if(!clear&&world63OwnerPlay&&road.avenue?.edge&&(dx!==stepX||dy!==stepY)&&\n         clearRoad(x,y,hullAngle,false,false,hullAngle)&&sweptDriveGround(\n          {x,y,heading:hullAngle},{x:x+stepX,y:y+stepY,heading:hullAngle},\n          (u,v,a)=>clearRoad(u,v,a,false,false,hullAngle))){\n       dx=stepX;dy=stepY;nx=x+dx;ny=y+dy;clear=true\n      }\n      if(!clear){";
assert.equal(src.split(after).length,2);
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const title=activeDepotTitle({now:15000,me:{caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000}}},i=>i===0);
assert.equal(title?.model,0);
const model=models.sedan,hull=(x,y,a)=>({...roadVehicleFootprint({x,y,angle:a,style:'sedan'}),level:'surface'});
const scope=part(src,'function inTunnel(', 'let roadTrip=null');
const movement=part(src,'    const direction=reverse?-1:1;', '    const offset=Math.atan2(Math.sin(tangent-heading)');
const make=code=>new Function('env',`
 const {world,express,rail,arterialHalf,onRoad,models,clearDriveHull,easingDriveHull,driveSurface,followLane,sweptDriveGround,
  approachDriveFixture,roadVehicleContact,hull,title}=env;
 const world63OwnerPlay=true,coastService=false,garage={selected:title.model,distance:0},cars=[[0,0,0,0,'sedan']];
 let x,y,heading,bodyYaw,laneYaw=0;
 `+scope+`
 const now=()=>1,performance={now};
 return (p,dynamic=[])=>{
  ({x,y,heading}=p);bodyYaw=heading;garage.distance=0;
  const reverse=false,dt=1/60,tell=s=>messages.push(s),messages=[],contact=[];
  let throttle=240,tangent=heading,staticContactUntil=0,brakeUntil=0,wheelRoll=0;
  const carContactAt=(u,v,a,prior)=>roadVehicleContact(dynamic,hull(x,y,prior),hull(u,v,a));
  const stopOnVehicleContact=c=>{contact.push(c);throttle=0};
  `+code+`
  return {x,y,heading,messages,contact,throttle,distance:garage.distance,surface:driveSurface(world.at(x,y),x,y)}
 };
 `)({world,express,rail,arterialHalf,onRoad,models,clearDriveHull,easingDriveHull,driveSurface,followLane,sweptDriveGround,
  approachDriveFixture,roadVehicleContact,hull,title});
const actual=make(movement),published=make(movement.replace(after,before));
const origin={x:7893582,y:8349356,heading:0},base=world.at(origin.x,origin.y);
assert.equal(base.key,241552481);assert.equal(base.avenue.road,'杏林大道');
const strict=(x,y,a)=>clearDriveHull(world,model,x,y,a);
const knownSurfaceStop=(p,r)=>{
 const [dx,dy]=followLane(base,p.x-base.x,p.y-base.y,4,0);
 assert.equal(dx,4);assert.ok(Math.abs((p.y+dy)-r.y)<1e-7);
 assert.equal(driveSurface(world.at(r.probe.x,r.probe.y),r.probe.x,r.probe.y),null,'single actual reservation probe');
 assert.ok(strict(p.x,p.y,0));
 assert.equal(strict(p.x+dx,p.y+dy,0),false);
 const intended={x:p.x+4,y:p.y,heading:0};
 assert.ok(sweptDriveGround(p,intended,strict));
 assert.equal(published(p).distance,0);
 assert.deepEqual([actual(p).x,actual(p).y],[intended.x,intended.y]);
};
test('same road-edge input reaches the authored sidewalk without lawn-speed or position jumps',()=>{
 knownSurfaceStop(origin,{y:8349353.589717421,probe:{x:7893624,y:8349341.589717421}});
 knownSurfaceStop({x:7893540,y:8349338,heading:0},{y:8349336.112802868,probe:{x:7893506,y:8349324.112802868}});
 let p=origin;
 for(let i=0;i<4;i++){const q=actual(p);assert.ok(q.distance<=4.01);assert.ok(q.x>=p.x);p=q;}
 assert.deepEqual([p.x,p.y,p.surface],[7893598,8349356,'sidewalk']);
});
test('a real same-layer vehicle hull on the original input is still swept and stops travel',()=>{
 const other={...hull(origin.x+2*model[0]+1,origin.y,0),id:'separate-sedan'};
 assert.equal(stationaryRoadOverlap(hull(origin.x,origin.y,0),other),false);
 const q=actual(origin,[other]);
 assert.deepEqual([q.x,q.y,q.distance,q.throttle],[origin.x,origin.y,0,0]);
 assert.deepEqual(q.contact,[other]);
});
test('authored solid wall and tree still block the full-size car',()=>{
 const center=world.at(7896244,8349455),done={};
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
  const tile=world.at(center.x+420+i*840,center.y+360+j*720);
  if(!tile||tile.lake||tile.network?.tunnel)continue;
  for(const [x,y,w,h]of streetDriveBoxes(tile)){
   const kind=w===22&&h===16?'tree':w>75&&h>38?'wall':null;if(!kind||done[kind])continue;
   const left=tile.x+x,top=tile.y+y,fx=left+w/2,fy=top+h/2;
   const b={x:fx,y:fy,c:1,s:0,halfLength:w/2,halfWidth:h/2};
   for(const [u,v,heading] of [
    [left-model[0]-1,fy,0],[left+w+model[0]+1,fy,Math.PI],
    [fx,top-model[0]-1,Math.PI/2],[fx,top+h+model[0]+1,-Math.PI/2]
   ]){
    const p={x:u,y:v,heading},nx=u+4*Math.cos(heading),ny=v+4*Math.sin(heading);
    if(!strict(u,v,heading)||!stationaryRoadOverlap(hull(nx,ny,heading),b)||strict(nx,ny,heading))continue;
    const q=actual(p);
    assert.deepEqual(q,published(p));
    assert.ok(q.distance<4&&!stationaryRoadOverlap(hull(q.x,q.y,q.heading),b));done[kind]=[tile.key,x,y];
    break
   }
  }
 }
 assert.ok(done.wall&&done.tree,JSON.stringify(done));
});
