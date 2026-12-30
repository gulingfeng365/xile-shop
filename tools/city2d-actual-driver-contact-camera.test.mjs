import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {readBlock} from '../site/city2d-rebuild-district.js';
import {streetX,streetY,contains,overlaps} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {streetRow} from '../site/city2d-grid.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {flows,roadVehicleFootprint,stationaryRoadOverlap,roadVehicleContact,createRoadContactEpisodes} from '../site/city2d-traffic.js';
import {onRoad} from '../site/city2d-streets.js';
import {rail,express} from '../site/city2d-corridors.js';
import {arterialHalf} from '../site/city2d-network.js';
import {isSpecialStreetShape} from '../site/city2d-npc-street-mobility.js';

// Actual retained four-lane tile at the signed 9406·11562 western seam.
const raw=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9406-11561-road-seam.json',import.meta.url)));
const blocks=raw.places.flatMap(p=>p.blocks.map(b=>readBlock(raw,p,b)));
const area={around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,metro:{links:[],gates:new Map()}};
const original=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,original),tiles=new Map();
const world=Object.assign(Object.create(original),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),key=i+','+j,q=ground.lookup(i,j);
 if(!q.changed)return q.tile;
 if(!tiles.has(key))tiles.set(key,measuredTile(ground,area,i,j));
 return tiles.get(key)
}});
import {createDrivingLook} from '../site/city2d-projection.js';

const tile=world.at(streetX(9406),streetY(11562));
const traffic=flows(tile,580);
const originalCar=traffic.find(v=>v.route==='v9406/11562/1');
const blocker={...roadVehicleFootprint(originalCar),route:originalCar.route,kind:'car',level:'surface'};
const playerAt=(distance)=>({...roadVehicleFootprint({x:blocker.x-blocker.c*distance,y:blocker.y-blocker.s*distance,angle:originalCar.angle,style:'sedan'}),level:'surface',kind:'car'});
const front=playerAt(0),touch=front.halfLength+blocker.halfLength+1;
const start=playerAt(touch),attempt=playerAt(touch-4),back=playerAt(touch+20);
const source=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const physical=source.slice(source.indexOf('function portalRoadPeers('),source.indexOf('function manualLakeFooting()'));
function harness(){
 let x=start.x,y=start.y,bodyYaw=originalCar.angle,throttle=660,yawRate=1,brakeUntil=0,contactUntil=0,driveCameraContactUntil=0,contactSequence=0,trafficContact=null,now=0,events=[],messages=[];
 const drivingRegistered=null,hijackedCar=null,drivenStreetStyle=()=> 'sedan';
 const world63OwnerPlay=true,roadBodies=[blocker],roadWalkers=[],roadContactEpisodes=createRoadContactEpisodes(),performance={now:()=>now},canvas={dispatchEvent:e=>events.push(e)},tell=m=>messages.push(m),CustomEvent=class{constructor(type,o){this.type=type;this.detail=o.detail}};
 const driverBody=(px,py,angle)=>({...roadVehicleFootprint({x:px,y:py,angle,style:'sedan'}),level:'surface',kind:'car'});
 return eval(physical+`
({probe(t,to,from=start){now=t;x=from.x;y=from.y;throttle=660;yawRate=1;const hit=carContactAt(to.x,to.y,originalCar.angle);if(hit)stopOnVehicleContact(hit);return {hit,throttle,yawRate,brakeUntil,driveCameraContactUntil,contactSequence,trafficContact,events:events.length,messages:messages.length}},cameraContact(t){return t<driveCameraContactUntil},replace(bodies,people=[]){roadBodies.splice(0,Infinity,...bodies);roadWalkers.splice(0,Infinity,...people)}})`);
}
test('actual signed street vehicle: repeated physical bumper contact never restarts its camera impact episode',()=>{
 assert.equal(tile.fourLane,true);
 assert.ok(onRoad(world.at(start.x,start.y),start.x,start.y));
 assert.ok(onRoad(world.at(blocker.x,blocker.y),blocker.x,blocker.y));
 assert.equal(stationaryRoadOverlap(start,blocker),false);
 assert.equal(roadVehicleContact([blocker],start,attempt),blocker);
 const h=harness(),first=h.probe(100,attempt);
 assert.equal(first.hit,blocker);assert.equal(first.throttle,0);assert.equal(first.yawRate,0);
 assert.equal(first.driveCameraContactUntil,650);assert.equal(first.brakeUntil,520);
 const second=h.probe(700,attempt);
 assert.equal(second.hit,blocker); assert.equal(second.throttle,0);assert.equal(second.yawRate,0);
 assert.equal(second.brakeUntil,1120);assert.equal(second.driveCameraContactUntil,650);
 assert.equal(second.events,1);assert.equal(second.messages,1);
 const unseen=h.probe(1300,attempt);
 assert.equal(unseen.hit,blocker);assert.equal(unseen.driveCameraContactUntil,650);assert.equal(unseen.events,1);
 assert.equal(h.probe(1400,back).hit,null);
 assert.equal(h.probe(1500,back,back).hit,null);
 const resumed=h.probe(1600,attempt);
 assert.equal(resumed.hit,blocker);assert.equal(resumed.events,2);assert.equal(resumed.driveCameraContactUntil,2150);
});
test('real projection settles without being pinned a second time by the same bumper',()=>{
 const h=harness(),camera=createDrivingLook(),sample=(t,speed)=>camera.sample(t,{active:true,heading:originalCar.angle,speed,scale:1.5,contact:h.cameraContact(t)});
 for(let t=-1000;t<=0;t+=16)sample(t,600);
 h.probe(16,attempt);
 let last;
 for(let t=16;t<=592;t+=16)last=sample(t,0);
 assert.ok(Math.hypot(...last)>.2);
 h.probe(608,attempt);
 const actual=sample(608,0);
 assert.ok(Math.hypot(...actual)<Math.hypot(...last),'another probe must not pin a settling camera');
 const gap=Math.hypot(actual[0]-last[0],actual[1]-last[1])*1.5;
 assert.ok(gap<=3.001);
});
test('missing sample or anonymous visual contact cannot masquerade as physical separation',()=>{
 const h=harness();h.probe(100,attempt);
 h.replace([]);assert.equal(h.probe(200,start).hit,null);h.replace([blocker]);
 assert.equal(h.probe(1000,attempt).events,1);
 const anon={...blocker,route:undefined,id:undefined};h.replace([anon]);
 // Anonymous fallback cue remains timed as before; physical stopping is unconditional.
 assert.equal(h.probe(1100,attempt).throttle,0);const confirmed=h.probe(1300,attempt);
 assert.equal(confirmed.events,2);assert.equal(confirmed.driveCameraContactUntil,1850);
 assert.equal(h.probe(1500,attempt).driveCameraContactUntil,1850);
});
