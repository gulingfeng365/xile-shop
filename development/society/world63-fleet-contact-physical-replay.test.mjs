import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {fleetPlate} from '../../site/city2d-fleet.js';
import {isolatedFleetConditionDDL,makeIsolatedFleetCondition} from './world63-fleet-contact-condition.mjs';
const mapSource=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const city=0,plate=fleetPlate(city,41),vehicleId='fixture-registration-11';
const actor={uid:'qa-fixture',cid:'fixture-character-one',generation:4,worldEpoch:'fixture-world-registered'};
let seq=0;
function wrap(db){
 return {prepare(sql){return {bind(...params){const named=Object.fromEntries(params.map((value,i)=>['?'+(i+1),value]));
  return {async first(){return db.prepare(sql).get(named)},
   async run(){return {meta:db.prepare(sql).run(named)}}}
 }}}}
}
function fixture(t){
 const uri='file:isolated-fleet-contact-'+(++seq)+'?mode=memory&cache=shared';
 const db=new DatabaseSync(uri);
 db.exec('PRAGMA foreign_keys=ON;'+isolatedFleetConditionDDL+'CREATE TABLE fixture_wallet(balance INTEGER);INSERT INTO fixture_wallet VALUES (37);');
 db.prepare('INSERT INTO fixture_fleet_title VALUES(?,?,?,?,1,91,5)').run(vehicleId,actor.uid,city,plate);
 db.prepare('INSERT INTO fixture_fleet_actor VALUES(?,?,?,?)').run(actor.uid,actor.cid,actor.generation,actor.worldEpoch);
 db.prepare('INSERT INTO fixture_fleet_motion VALUES(?,?,?,?,?,3,31,11000,?)')
  .run(actor.uid,actor.cid,actor.generation,actor.worldEpoch,vehicleId,'surface');
 const owner=Object.freeze({}),source=new Map();
 const fresh=()=>makeIsolatedFleetCondition({enabled:true,owner,readCommittedContact:async key=>source.get(key)});
 const edge={...actor,episodeId:'first-contact',vehicleId,city,plate,controlRevision:3,frameRevision:31,motionMs:11000,
  level:'surface',drivingLevel:'surface',counterpartId:'solid-fixture-car',counterpartKind:'solid-vehicle',
  counterpartLevel:'surface',motionDisposition:'blocked-solid-contact',episodeStart:true,startedOverlapping:false};

 t.after(()=>{if(db.isOpen)db.close()});
 const adapter=wrap(db),svc=fresh();
 return {db,adapter,source,fresh,owner,edge,uri,
  submit:(who=owner,key=edge.episodeId)=>svc.applyContact(adapter,who,key),
  read:(scope=actor)=>svc.readCondition(adapter,scope),
  count:()=>db.prepare('SELECT count(*) AS n FROM fixture_fleet_contact').get().n,
  balance:()=>db.prepare('SELECT balance FROM fixture_wallet').get().balance};
}

import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {arterialHalf} from '../../site/city2d-network.js';
import {rail,express} from '../../site/city2d-corridors.js';
import {onRoad,followLane} from '../../site/city2d-streets.js';
import {models} from '../../site/city2d-vehicles.js';
import {clearDriveHull,easingDriveHull,driveSurface,approachDriveFixture} from '../../site/city2d-drive-ground.js';
import {createRoadContactEpisodes,roadVehicleContact,roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const segment=(a,b)=>{const i=mapSource.indexOf(a),j=mapSource.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return mapSource.slice(i,j)};
const vehicleBody=(x,y,angle)=>({...roadVehicleFootprint({x,y,angle,style:'sedan',shape:'sedan'}),level:'surface'});
const fixtureMotion=new Function('env',`
 const {world,express,rail,arterialHalf,onRoad,models,clearDriveHull,easingDriveHull,driveSurface,followLane,approachDriveFixture,
 createRoadContactEpisodes,roadVehicleContact,vehicleBody}=env;
 const world63OwnerPlay=true,coastService=false,garage={selected:0,distance:0},cars=[[0,0,0,0,'sedan']];
 let x,y,heading,laneYaw=0,bodyYaw,t,throttle,yawRate,brakeUntil=0,staticContactUntil=0,contactUntil=0,trafficContact,contactSequence=0;
 const actions=[],roadWalkers=[],roadBodies=[],roadContactEpisodes=createRoadContactEpisodes();
 const performance={now:()=>t},tell=s=>actions.push({cue:s});
 const driverBody=vehicleBody,canvas={dispatchEvent:e=>actions.push({type:e.type,detail:e.detail})};
 class CustomEvent{constructor(type,{detail}){Object.assign(this,{type,detail})}}
 `+segment('function carContactAt(', 'function manualLakeFooting(')+
 segment('function inTunnel(', 'let roadTrip=null')+`
 return (pos,time,others=[])=>{
  ({x,y,heading}=pos);t=time;bodyYaw=heading;
  roadBodies.splice(0,roadBodies.length,...others);
  const reverse=false,dt=1/60;let tangent=heading,wheelRoll=0;
  const before=actions.length;
  throttle=240;yawRate=1;garage.distance=0;
  `+segment('    const direction=reverse?-1:1;', '    const offset=Math.atan2(Math.sin(tangent-heading)')+`
  return {x,y,distance:garage.distance,throttle,events:actions.slice(before)};
 };
 `);
const newDrive=()=>fixtureMotion({world,express,rail,arterialHalf,onRoad,models,
 clearDriveHull,easingDriveHull,driveSurface,followLane,approachDriveFixture,
 createRoadContactEpisodes,roadVehicleContact,vehicleBody});

test('a render replay of a blocked car is not authoritative; the one isolated same-frame contact commits at most once',async t=>{
 const drive=newDrive(),f=fixture(t);
 const p={x:7896244,y:8349455,heading:0};
 const own=vehicleBody(p.x,p.y,p.heading),other={...vehicleBody(p.x+2*own.halfLength+1,p.y,p.heading),kind:'car',id:'fixture-other-car'};
 assert.equal(world.at(p.x,p.y).key,241552484);
 assert.ok(clearDriveHull(world,models.sedan,p.x+4,p.y,p.heading));
 assert.equal(stationaryRoadOverlap(own,other),false);
 assert.equal(roadVehicleContact([other],own,vehicleBody(p.x+4,p.y,p.heading)),other);
 const a=drive(p,100,[other]),b=drive(p,100,[other]);
 assert.deepEqual([a.x,a.y,a.distance,a.throttle],[p.x,p.y,0,0]);
 assert.deepEqual([b.x,b.y,b.distance,b.throttle],[p.x,p.y,0,0]);
 const claimed=a.events.find(q=>q.type==='xile:local-vehicle-contact');
 assert.deepEqual(Object.keys(claimed.detail).sort(),['kind','severity']);
 assert.equal(b.events.filter(q=>q.type==='xile:local-vehicle-contact').length,0);
 f.source.set('render',claimed.detail);
 assert.equal((await f.submit(f.owner,'render')).code,'not-a-confirmed-contact');
 assert.deepEqual([f.count(),(await f.read()).condition,f.balance()],[0,91,37]);
 // This one record is injected by the isolated trusted-owner fixture. The
 // DOM callback never writes it or supplies episode/vehicle identity.
 const edge={...f.edge,counterpartId:other.id};
 f.source.set(edge.episodeId,edge);
 const receipt=await f.submit();assert.equal(receipt.replay,false);
 f.db.exec('UPDATE fixture_fleet_motion SET frame_revision=32,motion_ms=11025');
 const replay=await f.submit();assert.equal(replay.replay,true);
 assert.deepEqual(replay.receipt,receipt.receipt);
 for(const [id,patch] of [['same-id-retimed',{episodeId:edge.episodeId,frameRevision:32,motionMs:11025}],
  ['alias-same-frame',{episodeId:'alias-same-frame'}]]){
  if(id==='same-id-retimed'){
   f.source.set(edge.episodeId,{...edge,...patch});
   assert.equal((await f.submit()).code,'contact-stale-or-duplicate-frame');
   f.source.set(edge.episodeId,edge);
  }else{
   f.db.exec('UPDATE fixture_fleet_motion SET frame_revision=31,motion_ms=11000');
   f.source.set(id,{...edge,...patch});
   assert.equal((await f.submit(f.owner,id)).code,'contact-stale-or-duplicate-frame');
  }
 }
 assert.deepEqual([f.count(),(await f.read()).condition,(await f.read()).revision,f.balance()],[1,90,6,37]);
});
test('actual fixed-building stop does not become a wear-eligible vehicle contact when re-rendered',async t=>{
 const drive=newDrive(),f=fixture(t);
 const p={x:7893627,y:8347172,heading:-Math.PI/2};
 assert.equal(world.at(p.x,p.y).key,241489994);
 const a=drive(p,100),b=drive(p,100);
 assert.deepEqual([a.y,a.distance,a.throttle],[8347169,3,0]);
 assert.deepEqual([b.y,b.distance,b.throttle],[8347169,3,0]);
 assert.ok(a.events.some(e=>e.cue?.includes('固定障碍')));
 assert.ok(![...a.events,...b.events].some(e=>e.type==='xile:local-vehicle-contact'));
 f.source.set('wall',{...f.edge,episodeId:'wall',counterpartId:'static-building',counterpartKind:'static-fixed'});
 assert.equal((await f.submit(f.owner,'wall')).code,'not-a-confirmed-contact');
 assert.equal((await f.submit(f.owner,'wall')).code,'not-a-confirmed-contact');
 assert.deepEqual([f.count(),(await f.read()).condition,f.balance()],[0,91,37]);
});
