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
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {createRoadContactEpisodes} from '../../site/city2d-traffic.js';
import {fleetPlate} from '../../site/city2d-fleet.js';

const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const title=activeDepotTitle({now:15000,me:{caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000}}},i=>i===0);
const model=models.sedan,scope=part(src,'function inTunnel(', 'let roadTrip=null');
const movement=part(src,'    const direction=reverse?-1:1;', '    const offset=Math.atan2(Math.sin(tangent-heading)');
const collision=part(src,'function driverBody(', 'function manualLakeFooting(');
const make=new Function('env',`
 const {world,express,rail,arterialHalf,onRoad,models,clearDriveHull,easingDriveHull,driveSurface,followLane,sweptDriveGround,
  approachDriveFixture,roadVehicleContact,roadVehicleFootprint,title,createRoadContactEpisodes}=env;
 const world63OwnerPlay=true,coastService=false,garage={selected:title.model,distance:0},cars=[[0,0,0,0,'sedan']];
 let x,y,heading,bodyYaw,laneYaw=0,roadBodies=[],roadWalkers=[],throttle=0,yawRate=0,brakeUntil=0,
  contactUntil=0,staticContactUntil=0,contactSequence=0,trafficContact=null,t=0;
 const roadContactEpisodes=createRoadContactEpisodes(),events=[],messages=[],performance={now:()=>t};
 const tell=s=>messages.push(s),canvas={dispatchEvent:e=>events.push(e.type)};
 const localRoadBody=v=>({...roadVehicleFootprint(v),level:'surface'});
 class CustomEvent{constructor(type){this.type=type}}
 ${scope}
 ${collision}
 return {start(p){({x,y,heading}=p);bodyYaw=heading},
 step(n,actors,at){throttle=n;roadWalkers=actors;t=at;
  const reverse=false,dt=1/60;let tangent=heading,wheelRoll=0;
  ${movement}
  return {x,y,heading,throttle,distance:garage.distance,events:[...events],messages:[...messages],key:trafficContact?.key};}
 };
`)({world,express,rail,arterialHalf,onRoad,models,clearDriveHull,easingDriveHull,driveSurface,followLane,sweptDriveGround,
 approachDriveFixture,roadVehicleContact,roadVehicleFootprint,title,createRoadContactEpisodes});
test('same genuine swept contact stops without restoring a prior game pose; a clear next tick resumes from the stop',t=>{
 const start=chooseRegisteredDepotBay(world,title).pickup;assert.ok(start);
 const makeFoot=(u,v)=>({x:u,y:v,kind:'pedestrian',id:'qa-fixture-foot',level:'surface',c:1,s:0,halfLength:7,halfWidth:7});
 const engine=make;engine.start(start);
 const prior=engine.step(240,[],700);assert.equal(prior.x,start.x+4);
 const car=(x,y)=>({...roadVehicleFootprint({x,y,angle:prior.heading,style:'sedan'}),level:'surface'});
 const a=car(prior.x,prior.y),b=car(prior.x+4,prior.y);
 let foot;
 for(let dx=30;dx<70&&!foot;dx++)for(let dy=-25;dy<25&&!foot;dy++){
  const p=makeFoot(prior.x+dx,prior.y+dy);
  if(!blocker('street',p.x,p.y,world,true)&&!stationaryRoadOverlap(a,p)&&roadVehicleContact([p],a,b))foot=p;
 }
 assert.ok(foot);
 const hit=engine.step(240,[foot],716);
 assert.equal(hit.throttle,0);assert.deepEqual([hit.x,hit.y,hit.distance],[prior.x,prior.y,prior.distance]);
 assert.notEqual(hit.x,start.x);
 assert.deepEqual(hit.events,['xile:local-vehicle-contact']);
 const paused=engine.step(0,[foot],732);
 assert.deepEqual([paused.x,paused.y,paused.distance,paused.key],[hit.x,hit.y,hit.distance,hit.key]);
 assert.deepEqual(paused.events,hit.events);
 const resume=engine.step(240,[],748);
 assert.equal(resume.x,hit.x+4);assert.equal(resume.distance,hit.distance+4);
 assert.deepEqual(resume.events,hit.events);
 t.diagnostic(JSON.stringify({tile:world.at(start.x,start.y).key,previous:start.x,prior:prior.x,hit:hit.x,paused:paused.x,resume:resume.x,fixture:[foot.x,foot.y]}));
});
