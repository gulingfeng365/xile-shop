// Isolated street render samples. No server, account writes or saved health.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import {avenues,corridor,rail} from '../site/city2d-corridors.js';
import {streetTop} from '../site/city2d-grid.js';
import {trackScene} from '../site/city2d-boulevard.js';
import {tramLength} from '../site/city2d-vehicles.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {sidewalkSafeFromTraffic} from '../site/city2d-npc-street-mobility.js';
import {createRoadContactEpisodes,createTramApproachContact} from '../site/city2d-traffic.js';
import * as impact from '../site/city2d-vehicle-impact.js';

const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=src.indexOf('function collectStreetTrams('),end=src.indexOf('const keepRoadClear=',start);
assert.ok(start>0&&end>start);
assert.match(src,/collectStreetTrams\(actors\);\s*resolveVehicleImpacts\(performance.now\(\),roadTime\)/);
const ctx=new Proxy({orbit:0},{get:(obj,k)=>obj[k]??(()=>{})});
const road=avenues.find(a=>a.tram);
function fixture(dir,city=road){
 const time=dir===1?3200:400;
 const tile=i=>({x:i*840,y:streetTop(city.j),avenue:corridor(i,city.j)});
 const tiles=Array.from({length:7},(_,n)=>tile(city.left+5+n));
 const world={at:x=>tile(Math.floor(x/840))};
 const scene=t=>{
  const list=[];
  for(const q of tiles)trackScene(ctx,q,t,-dir,list);
  return list;
 };
 const train=scene(time).find(a=>a.tramBody&&a.x>tiles[2].x).tramBody;
 const x=train.x+dir*(train.halfLength+10),y=train.y;
 const notes=[],me=Object.freeze({health:100,vitals:Object.freeze({natural:30})});
 const page={...impact,x,y,world,tramLength,rail,sidewalkSafeFromTraffic,pedestrianRoadPlace,
  crowd:[],world63OwnerPlay:true,indoor:()=>false,drawingLandscape:false,document:{hidden:false},
  car:false,silverRide:null,streetTramRide:null,trainRide:null,coastRide:null,cab:null,bridgeRide:null,passage:null,
  streetCombat:{ensure:()=>({}),float(){}},lastVehiclePose:new Map(),impactOffsets:new Map(),
  impactActors:new Map(),impactTracker:impact.createImpactTracker(),playerImpact:null,
  society:{visualReturnScope:()=>'a'.repeat(64),sessionRejected:()=>false,live:()=>true,roadClockPaused:()=>false,tradeSnapshot:()=>({me})},travelEpoch:1,
  tell:s=>notes.push(s),walkable:()=>true,startRoadCheck(){}};
 runInNewContext(src.slice(start,end),page);
 function tick(dt,actors=scene(time+dt),phase=time+dt){
  page.roadBodies=[];
  page.collectStreetTrams(actors);
  page.resolveVehicleImpacts(5000+dt,phase);
 }
 return {x,y,page,notes,me,tick,scene,time,train};
}

test('a visible advancing front hits a pedestrian once, shield first, with recovery',()=>{
 for(const d of [-1,1]){
  const {page,tick,notes,me,x}=fixture(d);
  tick(0);
  assert.equal(page.playerImpact,null);
  tick(40);
  assert.equal(page.playerImpact.vitals.natural,0);
  assert.equal(page.playerImpact.health,1);
  assert.ok((page.x-x)*d>0);
  for(let dt=80;dt<1800;dt+=40)tick(dt);
  assert.equal(notes.length,1);
  assert.equal(me.health,100);
  assert.equal(me.vitals.natural,30);
  const due=page.playerImpact.combatRecoverAt;
  assert.equal(impact.recoverImpactActor(page.playerImpact,due-1).applied,false);
  assert.equal(impact.recoverImpactActor(page.playerImpact,due).actor.health,100);
 }
});

test('a rider is protected while an exposed NPC still uses local impact rules',()=>{
 const {page,x,y,tick}=fixture(1);
 page.streetTramRide={};
 page.crowd=[{id:'on-foot',x,y},{id:'boarding',npcMobility:'transit',x,y}];
 tick(0);tick(40);
 assert.equal(page.playerImpact,null);
 assert.equal(page.impactActors.size,1);
 assert.ok(page.impactActors.has('on-foot'));
 assert.equal(page.impactOffsets.has('boarding'),false);
});

test('platform, bridge, missing frames and stale traffic do not inflict injury',()=>{
 for(const mode of ['scope','rejected','platform','bridge','missing','peer','hidden','paused','epoch','clock','jump','spawn','duplicate']){
  const {page,scene,time,tick,train}=fixture(1);
  if(mode==='platform')page.y+=rail.platform-rail.offset;
  if(mode==='bridge')page.bridgeRide={};
  if(mode!=='spawn')tick(0);
  if(mode==='scope')page.society.visualReturnScope=()=>'b'.repeat(64);
  if(mode==='rejected')page.society.sessionRejected=()=>true;
  if(mode==='hidden')page.document.hidden=true;
  if(mode==='paused')page.society.roadClockPaused=()=>true;
  if(mode==='epoch')page.travelEpoch++;
  const actors=scene(time+40);
  if(mode==='peer')for(const a of actors)delete a.tramFrame;
  if(mode==='duplicate')actors.push(...actors.slice());
  if(mode==='jump')actors.find(a=>a.tramBody?.id===train.id).tramBody.x+=120;
  tick(40,mode==='missing'?[]:actors,mode==='clock'?time:time+40);
  assert.equal(page.playerImpact,null,mode);
  page.document.hidden=false;
  tick(80);
  assert.equal(page.playerImpact,null,mode);
 }
});

test('a crawl causes no injury and minor contact only consumes shield',()=>{
 for(const speed of [0,20,28,60,110]){
  const {page,tick,train}=fixture(1);
  page.x=train.x+train.halfLength+8.5;
  tick(0);
  tick(100,[{tramFrame:{},tramBody:{...train,x:train.x+speed/10}}]);
  if(speed<=28)assert.equal(page.playerImpact,null);
  else{
   assert.equal(page.playerImpact.vitals.natural,speed===60?18:8);
   assert.equal(page.playerImpact.health,speed===60?100:82);
  }
 }
});

test('both rail directions use the local street impact path across every available city',()=>{
 const routes=avenues.filter(q=>q.tram);
 assert.ok(routes.length);
 for(const city of routes)for(const d of [-1,1]){
  const {page,tick,notes}=fixture(d,city);
  tick(0);tick(40);
  assert.equal(notes.length,1,city.road+' '+d);
  assert.equal(page.playerImpact.health,1);
 }
});

test('impact cooldown isolates vehicle and passenger keys, including separators',()=>{
 const tracker=impact.createImpactTracker();
 assert.equal(tracker.allow('a|b','c',0),true);
 assert.equal(tracker.allow('a','b|c',1),true);
 assert.equal(tracker.allow('a|b','c',799),false);
 assert.equal(tracker.allow('a|b','c',800),true);
 assert.equal(tracker.allow('a','b|c',800),false);
 assert.equal(tracker.allow('a','b|c',801),true);
 for(let i=0;i<20000;i++){
  assert.equal(tracker.allow('tram/'+i,'player',1000+i*20),true);
  assert.equal(tracker.allow('tram/'+i,'player',1001+i*20),false);
 }
 assert.equal(tracker.allow('a','b',NaN),false);
});

function driverFixture(dir,city=road){
 const {page,scene,time,train,notes,me}=fixture(dir,city);
 const driver={x:train.x+dir*(train.halfLength+45),y:train.y,halfLength:43,halfWidth:18,c:dir,s:0,level:'surface'};
 const events=[];
 Object.assign(page,{car:true,x:driver.x,y:driver.y,driverBody:()=>driver,tramApproachContact:createTramApproachContact(),
  roadContactEpisodes:createRoadContactEpisodes(),throttle:0,yawRate:0,brakeUntil:0,contactUntil:0,
  performance:{now:()=>page.now},canvas:{dispatchEvent:e=>events.push(e)},CustomEvent,contactSequence:0,trafficContact:null});
 const brake=src.slice(src.indexOf('function stopOnVehicleContact('),src.indexOf('function manualLakeFooting('));
 const render=src.slice(src.indexOf('  const streetDriver=world63OwnerPlay'),src.indexOf('  if(!yawAngle)for(const actor of actors.sort'));
 assert.ok(render.includes('stopOnVehicleContact('));
 runInNewContext(brake+'\nfunction check(t,roadTime){'+render+'}',page);
 const sample=(dt,wall=dt,actors=scene(time+dt))=>{
  page.roadBodies=[];page.now=5000+wall;
  page.collectStreetTrams(actors);
  page.check(page.now,time+dt);
 };
 return {sample,events,driver,notes,page,train,me};
}

test('an oncoming scheduled tram braking a stationary driver uses measured speed once',()=>{
 for(const dir of [-1,1]){
  const {sample,events,notes,page,me}=driverFixture(dir);
  sample(0);sample(40);sample(80);
  assert.equal(events.length,1);
  assert.ok(events[0].detail.severity>0);
  assert.ok(page.brakeUntil>page.now);
  assert.equal(notes.length,1);
  assert.match(notes[0],/倒地/);
  assert.equal(page.playerImpact.health,1);
  assert.equal(me.health,100);
  assert.equal(impact.recoverImpactActor(page.playerImpact,15040).applied,true);
 }
});

test('driver safety braking cannot grant injury from stale or ambiguous samples',()=>{
 for(const mode of ['driver moved','scope changed','wall gap','duplicate','paused','hidden','epoch','crawl','clipped']){
  const {sample,events,driver,page,train}=driverFixture(1);
  sample(0);
  if(mode==='driver moved')driver.x+=1;
  if(mode==='scope changed')page.society.visualReturnScope=()=>'c'.repeat(64);
  if(mode==='epoch')page.travelEpoch++;
  if(mode==='paused')page.society.roadClockPaused=()=>true;
  if(mode==='hidden')page.document.hidden=true;
  const b={...train,x:train.x+(mode==='crawl'?2.5:10)};
  if(mode==='clipped')b.halfLength-=5;
  const actor={tramFrame:{},tramBody:b};
  sample(100,mode==='wall gap'?5000:100,mode==='duplicate'?[actor,actor]:[actor]);
  assert.equal(page.playerImpact,null,mode);
  assert.equal(events.length,['paused','hidden','epoch'].includes(mode)?0:1,mode);
 }
});

test('each city and direction yields a single local driver impact across frame rates',()=>{
 for(const city of avenues.filter(a=>a.tram))for(const dir of [-1,1])for(const dt of [16,40,100,200]){
  const {sample,page,events,notes,me}=driverFixture(dir,city);
  sample(0);sample(dt);sample(dt*2);
  assert.equal(events.length,1,[city.road,dir,dt].join('/'));
  assert.equal(notes.length,1);
  assert.equal(page.playerImpact.injury,'requires-care');
  assert.equal(page.playerImpact.combatRecoverAt,15000+dt);
  assert.equal(me.health,100);
 }
});
