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

const actual=make(movement);
const point=(x,y,heading=-Math.PI/2)=>({x,y,heading});
const surf=(p)=>driveSurface(world.at(p.x,p.y),p.x,p.y);
const sweep=(p,q)=>sweptDriveGround(p,q,(x,y,a)=>clearDriveHull(world,model,x,y,a));
const at=(r)=>[r.x,r.y];
test('stock registered sedan may step from a paved road onto its clear shoulder and lawn',()=>{
 const a=point(7891107,8348612),b=point(7891107,8348608);
 const c=point(7891107,8348800,Math.PI/2),d=point(7891107,8348804,Math.PI/2);
 for(const [p,q,from,to]of [[a,b,'paved','sidewalk'],[c,d,'sidewalk','green']]){
  assert.equal(world.at(p.x,p.y).key,297);
  assert.equal(world.at(q.x,q.y).key,297);
  assert.equal(surf(p),from);assert.equal(surf(q),to);assert.equal(sweep(p,q),true);
  const r=actual(p);
  assert.deepEqual(at(r),at(q));assert.equal(r.distance,4);assert.deepEqual(r.contact,[]);
 }
});
test('a sidewalk-classified endpoint is still blocked by the authored market building',()=>{
 const p=point(7893627,8347172),q=point(7893627,8347168),tile=world.at(p.x,p.y);
 assert.equal(tile.key,241489994);
 assert.equal(surf(q),'sidewalk');
 const box=streetDriveBoxes(tile).find(([x,y,w,h])=>x===34&&y===12&&w===300&&h===153);
 assert.ok(box);
 const [l,t,w,h]=box,shape={x:tile.x+l+w/2,y:tile.y+t+h/2,c:1,s:0,halfLength:w/2,halfWidth:h/2};
 assert.equal(stationaryRoadOverlap(hull(p.x,p.y,p.heading),shape),false);
 assert.equal(stationaryRoadOverlap(hull(q.x,q.y,q.heading),shape),true);
 assert.equal(sweep(p,q),false);
 const r=actual(p);
 assert.equal(r.throttle,0);assert.ok(r.distance<4);assert.equal(r.y,8347169);
 assert.equal(stationaryRoadOverlap(hull(r.x,r.y,r.heading),shape),false);
});
test('an underpass cannot rotate into the overlapping upper road at the same scene position',()=>{
 const tile=world.at(9405*840+420,11583*720+420);
 assert.equal(tile.key,241281712);assert.equal(tile.network.tunnel,true);
 const x=tile.x+420,y=tile.y+rail.mid,heading=Math.PI/2;
 const permitted=new Function('world','express','rail','arterialHalf','onRoad','models','clearDriveHull','easingDriveHull', 'x','y','heading',
  'const world63OwnerPlay=true,coastService=false,bodyYaw=heading,garage={selected:0},cars=[[0,0,0,0,"sedan"]];'+scope+
  'return [inTunnel(world.at(x,y),x,y,heading),inTunnel(world.at(x,y),x,y,0),clearRoad(x,y,0),clearRoad(x,y,heading)];')
  (world,express,rail,arterialHalf,onRoad,models,clearDriveHull,easingDriveHull,x,y,heading);
 assert.deepEqual(permitted.slice(0,3),[true,false,false]);
 assert.equal(permitted[3],true,'native original lower plane remains available to the same pose');
});
