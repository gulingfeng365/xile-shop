import assert from 'node:assert/strict';
import {test} from 'node:test';
import {roadVehicleFootprint,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
import {footGait} from '../site/city2d-journey-guide.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {parkingBays,throughLane} from '../site/city2d-streets.js';
import {sampleNpcStreetMobility,npcCarOverlaps,NPC_CAR_CYCLE_MS} from '../site/city2d-npc-street-mobility.js';
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const silver=world.at(9337*width,originY(11592));
const sample=(tile,ms,occupied=[],options={})=>sampleNpcStreetMobility({tiles:[tile],ms,occupied,...options}).cars[0];
const bay=c=>[c.id,c.x,c.y,c.heading,c.selfParked];
for(const fps of [15,30,60,120]){
 test('Silver parked car stays in place alongside passing traffic at '+fps+' fps',()=>{
  const tile={...silver},car=sample(tile,15000);
  assert.equal(car.selfParked,true);
  assert.equal(car.driverInside,false);
  const lane={kind:'car',route:'h11592/122/1',angle:0,halfLength:43,halfWidth:18,
   x:car.x,y:tile.y+throughLane(tile,car.x-tile.x,1)};
  assert.equal(Math.abs(car.y-lane.y)-car.halfWidth-lane.halfWidth,14);
  assert.equal(npcCarOverlaps(car,lane,0),false);
  for(let step=0;step<=2*fps;step++){
   const t=step/fps;
   const actor={...lane,x:lane.x+(t-1)*160};
   const next=sample(tile,15000+t*1000,[actor]);
   assert.deepEqual(bay(next),bay(car),'car must not move when a gap is still clear');
  }
 });
}
test('leaving owner and returning owner approach the very same bay across the cycle boundary',()=>{
 const tile={...silver};
 for(let n=0;n<3;n++){
  const ms=n*NPC_CAR_CYCLE_MS;
  const parked=sample(tile,ms+18000),returned=sample(tile,ms+24000);
  assert.ok(parked.selfParked&&returned.selfParked);
  assert.deepEqual(bay(parked),bay(returned));
  assert.equal(sample(tile,ms+32000).selfParked,false,'owner can still drive away');
 }
});
test('initially occupied preferred bay stays excluded even as the other vehicle leaves',()=>{
 const tile={...silver};
 const preferred=sample({...silver},15000);
 const guard={x:preferred.x,y:preferred.y,heading:0,halfLength:43,halfWidth:18};
 const first=sample(tile,15000,[guard]);
 assert.ok(!npcCarOverlaps(first,guard,0));
 assert.notDeepEqual(bay(first),bay(preferred));
 assert.deepEqual(bay(sample(tile,15016)),bay(first));
 assert.deepEqual(bay(sample(tile,24000)),bay(first));
});
test('actual occupied bays and stolen identity cannot produce a duplicate',()=>{
 const tile={...silver},car=sample(tile,15000);
 const all=parkingBays(tile).map(q=>({x:q.x+tile.x,y:q.y+tile.y,heading:0,halfLength:43,halfWidth:18}));
 assert.equal(sample(tile,15001,all),undefined);
 assert.equal(sample(tile,15002,[],{stolen:[car.id]}),undefined);
});
for(const wantsRun of [false,true]){
 test((wantsRun?'running':'walking')+' into the parked car stops the player even as lane traffic approaches',()=>{
  const tile={...silver},car=sample(tile,15000);
  const lane={kind:'car',route:'h11592/122/1',angle:0,halfLength:43,halfWidth:18,
   x:car.x,y:tile.y+throughLane(tile,car.x-tile.x,1)};
  const {pace}=footGait({wantsRun,moving:true});
  const x=car.x;
  let y=car.y+40,hits=0;
  for(let step=0;step<60;step++){
   const next=sample(tile,15000+step*1000/60,step<30?[]:[lane]);
   const body=roadVehicleFootprint({...next,angle:next.heading});
   const target=y-pace/60;
   if(pedestrianVehicleBlocked([body],x,y,x,target))hits++;
   else y=target;
   assert.deepEqual(bay(next),bay(car));
  }
  assert.ok(hits>=30);
  assert.ok(y>car.y+car.halfWidth&&y<car.y+40);
 });
}
test('actual through-vehicle overlap remains excluded even after selecting a bay',()=>{
 const tile={...silver},car=sample(tile,15000);
 const blocker={kind:'bus',route:'bus-1',x:car.x,y:car.y,angle:0,halfLength:64,halfWidth:24};
 const alternate=sample(tile,15020,[blocker]);
 assert.ok(alternate);
 assert.ok(!npcCarOverlaps(alternate,blocker,0));
 assert.deepEqual(bay(sample(tile,15040)),bay(alternate));
});

import {readFileSync} from 'node:fs';
import {trackScene} from '../site/city2d-boulevard.js';
import {avenues,railClock} from '../site/city2d-corridors.js';
import {busSeatScope,confirmedBusResumePhase} from '../site/city2d-bus-continuation.js';
import {tramPose} from '../site/city2d-npc-street-mobility.js';
const page=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const route=avenues.find(q=>q.tram),station=route.stops[0];
const block=world.at(station.i*width,originY(station.j));
const render=new Function('tile','streetTime','roadTime','animateBlock',`
 const ctx=new Proxy({orbit:0},{get:(o,k)=>o[k]??(()=>{})}),actors=[],rule={lights:[0,0]},track=null,cab=null;
 ${page.slice(page.indexOf('   if(rule)rules.set(tile,')+page.match(/   if\(rule\)rules.set\(tile,.*\n/)[0].length,page.indexOf('   for(const station of paintSpecial)'))}
 return actors.filter(a=>a.tramBody);
`);
for(const d of [-1,1])test('tram drawing and collision match the observed vehicle under a split clock '+d,()=>{
 let sampled=0,opens=0;
 for(let t=0;t<6400;t+=100){
  const tram=tramPose(block,t,d),actors=render(block,t*2/3,t,trackScene);
  const body=actors.find(a=>a.tramBody.c===d)?.tramBody;
  if(!tram){assert.equal(body,undefined);continue}
  assert.ok(body);
  assert.equal(body.x,tram.x);assert.equal(body.y,tram.y);
  if(tram.doors>=.6)opens++;
  sampled++;
 }
 assert.ok(opens&&sampled>opens);
});
test('unobserved or mismatched tram never offers a street boarding',()=>{
 const ms=800,tram=tramPose(block,ms,1),actors=render(block,0,ms,trackScene);
 const offer=new Function('world','x','y','society','roadBodies','tramPose',
  page.slice(page.indexOf('function nearbyBoardableTram('),page.indexOf('function updateStreetTramRide('))+'return nearbyBoardableTram()');
 const check=(t,bodies,offset=36)=>offer(world,tram.x,tram.y+offset,{trafficTime:()=>t},bodies,tramPose);
 const bodies=actors.map(a=>a.tramBody);
 assert.equal(check(ms,bodies).dir,1);
 assert.equal(check(ms,bodies,-36),null);
 assert.equal(check(null,bodies),null);
 assert.equal(check(ms,[]),null);
 assert.equal(check(ms,bodies.map(b=>({...b,x:b.x+100}))),null);
});

// Use the same clock factory that the boarding button installs. The original
// deterministic rides use preview time. Owner rides below must additionally
// reconcile the public sample and scope after a suspended tab.
const clockStart=page.indexOf('function passengerClock('),clockEnd=page.indexOf('const openTransit=transport(',clockStart);
assert.ok(clockStart>=0&&clockEnd>clockStart);
const makeClock=new Function('society','world63OwnerPlay','busSeatScope','confirmedBusResumePhase','Date','performance',`
 const document={hidden:false},travelEpoch=0,tell=()=>{};
 ${page.slice(clockStart,clockEnd)}
 return passengerClock();
`);
function streetRide(dir,ms=dir===1?800:4400,owner=false){
 const p=route.stops[3],tile=world.at(p.i*width,originY(p.j)),tram=tramPose(tile,ms,dir);
 const runner=new Function('railClock','rail','world','tramPose','tile','tram','ms','society','clock','walkable',`
 const canvas={dataset:{}},tell=()=>{},roadBodies=[],path=[];
 let x=tram.x,y=tram.y,streetTramRide={x,y,dir:tram.dir,boardedAt:tile.key,departure:ms,clock};
 ${page.slice(page.indexOf('function updateStreetTramRide('),page.indexOf('function tryStreetCarjack('))}
 return (manual=false)=>{
  if(manual)alightStreetTram();else updateStreetTramRide();
  return {x,y,on:!!streetTramRide};
 };
 `);
 let t=ms,wall=0,reads=0;
 const sample={visualReturnScope:'a'.repeat(64),me:{},paused:false};
 const timer={now:()=>wall},society={
  trafficTime:()=>t,visualReturnScope:()=>'a'.repeat(64),sessionRejected:()=>false,roadClockPaused:()=>false,
  refreshResidents:async()=>{
   reads++;
   return {...sample,trafficClock:{protocol:'world63-dual-phase-v1',revision:1,
    rate:1.5,worldMs:Math.floor(t*1.5),motionMs:t,paused:false}};
  }
 };
 const clock=makeClock(society,owner,busSeatScope,confirmedBusResumePhase,timer,timer);
 const run=runner(railClock,{mid:360,platform:86},world,tramPose,tile,tram,ms,society,clock,(u,v)=>!blocker('street',u,v,world,true));
 return {tram,tile,sample,reads:()=>reads,step:(dt,manual=false)=>{
  t=dt==null?null:ms+dt;wall=Math.max(wall,dt??0);return run(manual);
 }};
}
for(const dir of [-1,1]){
 test('same street tram crosses three blocks to the correct platform '+dir,()=>{
  const {tram,tile,step}=streetRide(dir);
  let last=tram.x;
  for(let dt=0;dt<11900;dt+=40){
   const q=step(dt);
   assert.ok(q.on);
   assert.ok((q.x-last)*dir>=-1e-5&&Math.abs(q.x-last)<17);
   last=q.x;
  }
  assert.deepEqual(step(12800),{x:tile.x+631+dir*2520,y:tile.y+360+dir*86,on:false});
 });
 test('clock interruption or mid-block tap cannot eject a rider '+dir,()=>{
  const {step}=streetRide(dir);
  const current=step(3000);
  assert.deepEqual(step(null),current);
  assert.deepEqual(step(3000,true),current);
 });
}
for(const dir of [-1,1])test('background gap stops at first station '+dir,()=>{
 const {tile,step}=streetRide(dir);
 const moving=step(4400);
 assert.deepEqual(step(1000),moving);
 assert.deepEqual(step(75000),{x:tile.x+631+dir*2520,y:tile.y+360+dir*86,on:false});
});

for(const dir of [-1,1])test('owner tram waits for a fresh sample before alighting at the first real platform '+dir,async()=>{
 const {tile,step,reads,sample}=streetRide(dir,undefined,true);
 const moving=step(2000);
 assert.equal(moving.on,true);
 sample.paused=true;
 assert.deepEqual(step(75000),moving);
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(step(75001,true),moving);
 assert.equal(reads(),1);
 sample.paused=false;
 assert.deepEqual(step(76100),moving);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(reads(),2);
 assert.deepEqual(step(76101),{x:tile.x+631+dir*2520,y:tile.y+360+dir*86,on:false});
});
test('a different confirmed scope cannot advance or discharge the original tram rider',async()=>{
 const {step,sample,reads}=streetRide(1,undefined,true);
 const before=step(2000);
 sample.visualReturnScope='b'.repeat(64);
 assert.deepEqual(step(75000),before);
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(step(77000,true),before);
 assert.equal(reads(),1);
});

import {createRoadClearance,stationaryRoadOverlap} from '../site/city2d-traffic.js';
for(const fps of [10,30,60,120])for(const bus of [false,true])
 test('stationary queue stays solid after 7s and 8s then releases '+fps+' fps bus='+bus,()=>{
 const clear=createRoadClearance();
 const footprint=v=>({...roadVehicleFootprint(v),route:v.route,kind:v.bus?'bus':'car',level:'surface'});
 const parked=Object.freeze({...footprint({x:280,y:0,angle:Math.PI/2,shape:'compact'}),kind:'parked',depotKey:'bay:7'});
 const moving={route:'h11593/9465/-1',axis:0,d:-1,x:600,y:0,angle:Math.PI,shape:'compact',bus};
 let held=false,last=moving.x;
 for(let i=0;i<=fps*20;i++){
  const ms=i*1000/fps;
  const [p]=clear([{...moving,x:600-ms*.09}],ms<16000?[parked]:[],ms,footprint);
  assert.ok(Math.abs(p.y)<1e-6);
  assert.ok(p.x<=last+1e-6);
  if(ms<16000){
   assert.equal(stationaryRoadOverlap(footprint(p),parked),false,'hit parked body at '+ms);
   held||=!!p.brake;
  }
  last=p.x;
 }
 assert.ok(held&&last<parked.x);
});
