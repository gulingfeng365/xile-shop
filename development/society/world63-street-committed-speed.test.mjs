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
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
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
  let throttle=p.throttle??240,tangent=heading,staticContactUntil=0,brakeUntil=0,wheelRoll=0;
  const carContactAt=(u,v,a,prior)=>roadVehicleContact(dynamic,hull(x,y,prior),hull(u,v,a));
  const stopOnVehicleContact=c=>{contact.push(c);throttle=0};
  `+code+`
  return {x,y,heading,messages,contact,throttle,distance:garage.distance,surface:driveSurface(world.at(x,y),x,y)}
 };
 `)({world,express,rail,arterialHalf,onRoad,models,clearDriveHull,easingDriveHull,driveSurface,followLane,sweptDriveGround,
  approachDriveFixture,roadVehicleContact,hull,title});
const base=world.at(7893582,8349356);
const {kmh}=await import('../../site/city2d-grid.js');
const move=make(movement,followLane);
const throttle=70/.15;
const meter = part(src,'    const pace=world63OwnerPlay&&manualDistanceStart', "    $('step').textContent=speed+' km/h';");
function labelled(q,{formal=true,manual=true,seconds=1/60}={}){
 return new Function('env',`
 const {kmh,world63OwnerPlay,manualDistanceStart,throttle,dt,garage}=env;
 `+meter+`
 return speed;
 `)({kmh,world63OwnerPlay:formal,manualDistanceStart:manual?2000:null,throttle:q.throttle,dt:seconds,garage:{distance:2000+q.distance}});
}
const curving={x:7893899.930207859,y:8350930,heading:Math.PI/2,throttle};
test('real ordinary Joy City bend shows committed 71 km/h rather than the 70 command',t=>{
 assert.equal(world.at(curving.x,curving.y).key,241594139);
 assert.ok(clearDriveHull(world,model,curving.x,curving.y,curving.heading));
 let q=curving,sum=0;const frameLabels=[];
 for(let i=0;i<10;i++){
  q=move(q);
  assert.equal(q.surface,'paved');
  assert.equal(q.throttle,throttle);
  const observed=labelled(q);assert.equal(observed,Math.round(kmh(q.distance*60)));frameLabels.push(observed);
  assert.equal(labelled(q,{formal:false}),70);
  sum+=q.distance;
 }
 assert.ok(frameLabels.some(n=>n>70));
 assert.equal(Math.round(kmh(sum/(10/60))),71);
 t.diagnostic(JSON.stringify({tile:241594139,labelBefore:70,frameLabels,travel:sum,seconds:10/60,realKmh:kmh(sum/(10/60))}));
});
test('original straight heading remains at 70; stopped and ramp displays keep their rules',()=>{
 const straight=move({x:7892122,y:8346716,heading:0,throttle});
 assert.equal(straight.surface,'paved');
 assert.equal(labelled(straight),70);
 assert.equal(labelled({distance:2,throttle:0}),0);
 assert.equal(labelled({distance:8,throttle},{manual:false}),70);
});
