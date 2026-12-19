// Release gate: R136 Git mirror, not a Worker build or a browser test.
// Extract the actual driving microsteps; fake neither a production title
// nor driving entitlement (the existing activeDepotTitle check uses an in-memory fixture).
// Reconstruct both source candidates from exact anchors, without merging them.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {arterialHalf} from '../../site/city2d-network.js';
import {rail,express,section,laneOffset} from '../../site/city2d-corridors.js';
import {onRoad,roadCenter,throughLane,followLane,pedestrianRoadPlace} from '../../site/city2d-streets.js';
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
const p=drive(combination,near,13);
const a=analogOnly(p),positive=combination(p);
assert.equal(a.throttle,0);assert.equal(positive.throttle,240);
const motion=positive.distance;
const prior=hull(p.x,p.y,p.heading),next=hull(positive.x,positive.y,p.heading);
const placed=(u,v,level='surface')=>({x:u,y:v,kind:'pedestrian',id:'isolated-original-sidewalk-foot',level,c:1,s:0,halfLength:7,halfWidth:7});
function locateFoot(){
 for(let u=Math.floor(p.x-53);u<=p.x+53;u++)for(let v=Math.floor(p.y-30);v<=p.y+30;v++){
  if(blocker('street',u,v,world,true)||!['road','zebra'].includes(pedestrianRoadPlace(world.at(u,v),u,v)))continue;
  const f=placed(u,v);
  if(stationaryRoadOverlap(prior,f)||!roadVehicleContact([f],prior,next))continue;
  const q=combination(p,[f]);
  if(q.contact.includes(f)&&q.throttle===0)return f;
 }
}
const fixture=locateFoot();
test('at the original step-14 fallback, a real walkable footpoint still blocks the combined candidate',t=>{
 assert.ok(motion>3.99);
 assert.ok(fixture);
 const q=combination(p,[fixture]),l=combination(p,[{...fixture,level:'underpass'}]);
 assert.equal(q.distance,0);assert.equal(q.x,p.x);assert.equal(q.y,p.y);
 assert.ok(q.contact.includes(fixture));
 assert.deepEqual(l,positive);
 t.diagnostic(JSON.stringify({tile:base.key,p:[p.x,p.y],accepted:[positive.x,positive.y],walkingFoot:[fixture.x,fixture.y]}));
});
test('the original hard fixture cannot be bypassed by either taper candidate',t=>{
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
    const from={x:u,y:v,heading},nx=u+4*Math.cos(heading),ny=v+4*Math.sin(heading);
    if(!clearDriveHull(world,model,u,v,heading)||!stationaryRoadOverlap(hull(nx,ny,heading),b)||clearDriveHull(world,model,nx,ny,heading))continue;
    const v0=original(from),vc=combination(from);
    assert.equal(vc.throttle,0);
    assert.deepEqual(vc,v0);
    assert.ok(vc.distance<4&&!stationaryRoadOverlap(hull(vc.x,vc.y,vc.heading),b));done[kind]=[tile.key,left,top];
    break
   }
  }
 }
 assert.ok(done.wall&&done.tree,JSON.stringify(done));t.diagnostic(JSON.stringify(done));
});
