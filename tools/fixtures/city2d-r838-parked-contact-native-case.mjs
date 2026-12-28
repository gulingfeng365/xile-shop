import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {models} from '../../site/city2d-vehicles.js';
import {sampleNpcStreetMobility} from '../../site/city2d-npc-street-mobility.js';
import {clearDriveHull,sweptDriveGround,driveSurface} from '../../site/city2d-drive-ground.js';
import {roadVehicleFootprint,roadVehicleContact,stationaryRoadOverlap,createRoadContactEpisodes} from '../../site/city2d-traffic.js';
const F=JSON.parse(readFileSync(new URL('./r838-parked-contact-original.json',import.meta.url),'utf8'));
const world=expand(region(simulate(0)),0,()=>{});
function chooseRealBay(){
 for(let j=11617-3;j<=11617+3;j++)for(let i=9403-3;i<=9403+3;i++){
  const tile=world.at(i*840,originY(j));
  if(!tile||tile.lake||tile.avenue||tile.network?.tunnel)continue;
  for(let ms=0;ms<28000;ms+=2000){
   const c=sampleNpcStreetMobility({tiles:[tile],ms,crowd:[],clearFootway:()=>true}).cars.find(v=>v.selfParked);
   if(!c)continue;
   const angle=c.heading,body=roadVehicleFootprint({...c,angle,style:c.shape});
   for(const sign of [-1,1]){
    const u=sign*Math.cos(angle),v=sign*Math.sin(angle),gap=body.halfLength+models.sedan[0];
    const from={x:body.x+u*(gap+1),y:body.y+v*(gap+1),heading:angle};
    const to={x:from.x-u*4,y:from.y-v*4,heading:angle};
    if(!sweptDriveGround(from,to,(x,y,a)=>clearDriveHull(world,models.sedan,x,y,a)))continue;
    if(!world.at(from.x,from.y)||world.at(from.x,from.y)?.network?.tunnel)continue;
    return {tile,c,body,from,to};
   }
  }
 }
 throw Error('no actual accessible parked NPC bay in bounded real region');
}
function driver(candidate,bay,opts={}){
 const src=F.localBody+(candidate?F.candidate:F.contact)+F.stop;
 return new Function('world','roadVehicleFootprint','roadVehicleContact','createRoadContactEpisodes','bay','opts',`
 let x=bay.from.x,y=bay.from.y,bodyYaw=bay.from.heading;
 const world63OwnerPlay=true,car=opts.car!==false;
 const drivingRegistered=opts.drivingRegistered??'qa-registered-driving';
 const hijackedCar=opts.hijackedCar??null;
 const inTunnel=(tile)=>{if(tile?.network?.tunnel)throw Error('test must be actual surface');return false};
 const drivenStreetStyle=()=> 'sedan';
 const roadContactEpisodes=createRoadContactEpisodes(),roadBodies=[],roadWalkers=[];
 let throttle=100,yawRate=5,brakeUntil=0,contactUntil=0,trafficContact=null,contactSequence=0;
 const tells=[],events=[],tell=s=>tells.push(s),performance={now:()=>1000},canvas={dispatchEvent:e=>events.push(e)},CustomEvent=class{constructor(type,options){this.type=type;this.detail=options.detail}};
 `+src+`
 const self=localRoadBody({...bay.c,angle:bay.c.heading,style:bay.c.shape,route:bay.c.route,selfParked:true});
 if(!opts.excludeNPC)roadBodies.push(self);
 if(opts.others)roadBodies.push(...opts.others);
 if(opts.walkers)roadWalkers.push(...opts.walkers);
 return {self,check:(p=bay.to)=>carContactAt(p.x,p.y,p.heading),
  attempt(p=bay.to){const hit=carContactAt(p.x,p.y,p.heading);if(hit)stopOnVehicleContact(hit);else{x=p.x;y=p.y}
   return {hit:hit?.route??hit?.depotKey??hit?.id??null,x,y,throttle,yawRate,tells:[...tells],events:[...events]}},
  state:()=>({x,y}),roadBodies}
 `)(world,roadVehicleFootprint,roadVehicleContact,createRoadContactEpisodes,bay,opts)
}
test('actual R838 map parked NPC has a real collision body; original bypasses it, candidate stops exactly before own motion step',()=>{
 const bay=chooseRealBay();assert.ok(bay.c.npcOwned&&bay.c.selfParked);
 const old=driver(false,bay),fixed=driver(true,bay);
 assert.ok(old.self.selfParked&&old.self.parked);
 assert.equal(old.check(),null);
 const previous=old.attempt();assert.equal(previous.hit,null);assert.equal(previous.x,bay.to.x);
 const hit=fixed.attempt();assert.equal(hit.hit,bay.c.route);assert.equal(hit.x,bay.from.x);assert.equal(hit.y,bay.from.y);
 assert.equal(hit.throttle,0);assert.equal(hit.yawRate,0);assert.equal(hit.events.length,1);
 assert.equal(hit.events[0].type,'xile:local-vehicle-contact');
 assert.ok(hit.tells[0].includes('已停下'));
 const repeat=fixed.attempt();assert.equal(repeat.events.length,1);
 assert.equal(fixed.roadBodies[0].x,bay.c.x);assert.equal(fixed.roadBodies[0].y,bay.c.y);
 const away={x:bay.from.x+(bay.from.x-bay.to.x),y:bay.from.y+(bay.from.y-bay.to.y),heading:bay.from.heading};
 assert.equal(fixed.check(away),null);
 console.log(JSON.stringify({route:bay.c.route,parkedShape:bay.c.shape,surface:driveSurface(world.at(bay.from.x,bay.from.y),bay.from.x,bay.from.y),originalPenetrates:true,candidateStops:true,stationaryCarPreserved:true,separationAllowed:true}));
});
test('only exact still-driven registered key or own current street route excludes stale self paint; other parked recovery, pedestrian and level guards retained',()=>{
 const bay=chooseRealBay(),base=driver(true,bay).self;
 const registered={...base,depotKey:'qa-registered-driving',route:'own-painted',selfParked:false};
 const recovery={...base,depotKey:'recovery-other',route:'recovery-other',selfParked:true};
 const other={...base,depotKey:'other-parked',route:'other-parked',selfParked:true};
 assert.equal(driver(true,bay,{excludeNPC:true,others:[registered]}).check(),null);
 assert.equal(driver(true,bay,{excludeNPC:true,others:[registered,recovery]}).check()?.route,'recovery-other');
 assert.equal(driver(true,bay,{excludeNPC:true,others:[other]}).check()?.route,'other-parked');
 assert.equal(driver(true,bay,{drivingRegistered:'different',excludeNPC:true,others:[registered]}).check()?.route,'own-painted');
 assert.equal(driver(true,bay,{drivingRegistered:'',hijackedCar:{route:bay.c.route,parked:false}}).check(),null);
 assert.equal(driver(true,bay,{drivingRegistered:'',hijackedCar:{route:bay.c.route,parked:true}}).check()?.route,bay.c.route);
 assert.equal(driver(true,bay,{drivingRegistered:'',hijackedCar:{route:'wrong',parked:false}}).check()?.route,bay.c.route);
 const lower={...base,level:'underpass',route:'lower'};
 assert.equal(driver(true,bay,{excludeNPC:true,others:[lower]}).check(),null);
 const foot={...base,kind:'pedestrian',route:undefined,id:'foot',x:bay.to.x,y:bay.to.y,c:1,s:0,halfLength:8.25,halfWidth:8.25};
 // Put the pedestrian at the same forward bumper contact boundary, not the driver's center.
 const dx=(bay.to.x-bay.from.x)/4,dy=(bay.to.y-bay.from.y)/4;
 foot.x=bay.from.x+dx*(models.sedan[0]+8.25+1);foot.y=bay.from.y+dy*(models.sedan[0]+8.25+1);
 assert.equal(driver(true,bay,{excludeNPC:true,walkers:[foot]}).check()?.id,'foot');
 console.log(JSON.stringify({registeredOwnOnly:true,streetOwnOnly:true,parkedRecoveryBlocks:true,underpassUnchanged:true,pedestrianBlocks:true}));
});

