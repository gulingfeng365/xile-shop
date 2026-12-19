// Release gate: R136 Git mirror, not a Worker build or a browser test.
// Extract the actual driving microsteps; fake neither a production title
// nor driving entitlement (the existing activeDepotTitle check uses an in-memory fixture).
// Reconstruct both source candidates from exact anchors, without merging them.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {arterialHalf} from '../../site/city2d-network.js';
import {rail,express,section,laneOffset} from '../../site/city2d-corridors.js';
import {onRoad,roadCenter,throughLane,followLane} from '../../site/city2d-streets.js';
import {clearDriveHull,easingDriveHull,driveSurface,sweptDriveGround,streetDriveBoxes,approachDriveFixture} from '../../site/city2d-drive-ground.js';
import {roadVehicleContact,roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {models} from '../../site/city2d-vehicles.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {fleetPlate} from '../../site/city2d-fleet.js';

const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const before="      const [dx,dy]=!world63OwnerPlay||driveSurface(road,x,y)==='paved'\n       ?followLane(road,x-road.x,y-road.y,stepX,stepY):[stepX,stepY];\n      const nx=x+dx,ny=y+dy;\n      const hullAngle=world63OwnerPlay?heading+laneYaw:heading;\n      if(!clearRoad(nx,ny,hullAngle,false,world63OwnerPlay,hullAngle)){",after="      let [dx,dy]=!world63OwnerPlay||driveSurface(road,x,y)==='paved'\n       ?followLane(road,x-road.x,y-road.y,stepX,stepY):[stepX,stepY];\n      let nx=x+dx,ny=y+dy;\n      const hullAngle=world63OwnerPlay?heading+laneYaw:heading;\n      let clear=clearRoad(nx,ny,hullAngle,false,world63OwnerPlay,hullAngle);\n      // A taper's lane assist must not turn a valid manual input into a\n      // false curb stop. Retry only that same short, fully swept input;\n      // the existing moving-vehicle/pedestrian contact check still applies.\n      if(!clear&&world63OwnerPlay&&road.avenue?.edge&&(dx!==stepX||dy!==stepY)&&\n         clearRoad(x,y,hullAngle,false,false,hullAngle)&&sweptDriveGround(\n          {x,y,heading:hullAngle},{x:x+stepX,y:y+stepY,heading:hullAngle},\n          (u,v,a)=>clearRoad(u,v,a,false,false,hullAngle))){\n       dx=stepX;dy=stepY;nx=x+dx;ny=y+dy;clear=true\n      }\n      if(!clear){";
assert.equal(src.split(before).length,2);
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const title=activeDepotTitle({now:15000,me:{caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000}}},i=>i===0);
assert.equal(title?.model,0);
const model=models.sedan,hull=(x,y,a)=>({...roadVehicleFootprint({x,y,angle:a,style:'sedan'}),level:'surface'});
const scope=part(src,'function inTunnel(', 'let roadTrip=null');
const movement=part(src,'    const direction=reverse?-1:1;', '    const offset=Math.atan2(Math.sin(tangent-heading)');
const make=(code,followLane)=>new Function('env',`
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
const base=world.at(7893582,8349356);
const street=readFileSync(new URL('../../site/city2d-streets.js',import.meta.url),'utf8');
const fn=part(street,'export function followLane(', '// Tree ground clearance');
const oldAxis=' }else if(Math.abs(dy)<.001&&tile.avenue?.edge){';
const oldCorrection='  dy+=throughLane(tile,u+dx,side)+error*room(next)/room(prev)-v';
assert.equal(fn.split(oldAxis).length,2);
assert.equal(fn.split(oldCorrection).length,2);
const portable=fn.replace(oldAxis,' }else if(dx&&tile.avenue?.edge&&Math.abs(dy/dx)<.065){')
 .replace(oldCorrection,`  const alignment=Math.abs(dy/dx);
  const assist=Math.max(0,Math.min(1,(.065-alignment)/.025));
  dy+=assist*(throughLane(tile,u+dx,side)+error*room(next)/room(prev)-v)`);
const analog=new Function('roadCenter','throughLane','section','laneOffset','rail',portable.slice(7)+';return followLane;')
 (roadCenter,throughLane,section,laneOffset,rail);
const x=7893700,axis={x:7893582,y:8349356,heading:0},near={x,y:base.y+throughLane(base,x-base.x,-1),heading:Math.PI-Math.atan(.03)};
const drive=(move,p,n)=>{
 let q=p,firstStop=null;
 for(let i=0;i<n;i++){
  q=move(q);
  if(q.throttle===0&&firstStop===null)firstStop={step:i+1,x:q.x,y:q.y};
 }
 return {...q,firstStop,laneError:q.y-base.y-throughLane(base,q.x-base.x,-1)};
};
const original=make(movement,followLane);
const curbOnly=make(movement.replace(before,after),followLane);
const analogOnly=make(movement,analog);
const combination=make(movement.replace(before,after),analog);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('orientation resource alone introduces a drive-clearance stop in the real westbound taper',t=>{
 assert.equal(base.key,241552481);
 assert.equal(base.avenue.road,'杏林大道');
 const o=drive(original,near,20),a=drive(analogOnly,near,20);
 const c=drive(curbOnly,near,20),b=drive(combination,near,20);
 assert.equal(o.firstStop,null);
 assert.equal(b.firstStop,null);
 assert.deepEqual(o,c);
 close(o.x,7893620.035975724);
 close(b.x,o.x);
 close(a.x,7893648.023384221);
 assert.ok(a.firstStop);
 assert.equal(a.throttle,0);
 assert.ok(Math.abs(o.laneError)>55);
 assert.ok(Math.abs(b.laneError)<3.1);
 t.diagnostic(JSON.stringify({o:o.x,analogStop:a.firstStop,curbOnly:c.x,combined:b.x,combinedDelta:b.laneError}));
});
test('low-risk release candidate is the curb resource by itself; its exact-axis path is unchanged by the other resource',()=>{
 const o=drive(original,axis,4),a=drive(analogOnly,axis,4);
 const c=drive(curbOnly,axis,4),b=drive(combination,axis,4);
 assert.deepEqual(o,a);
 assert.deepEqual(c,b);
 assert.equal(o.x,axis.x);
 assert.deepEqual([c.x,c.y,c.surface],[7893598,8349356,'sidewalk']);
});
