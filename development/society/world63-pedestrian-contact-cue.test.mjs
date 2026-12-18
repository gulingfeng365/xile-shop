
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {onRoad} from '../../site/city2d-streets.js';
import {roadVehicleContact,createRoadContactEpisodes,roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const realContact=src.slice(src.indexOf('function carContactAt('),src.indexOf('function manualLakeFooting('));
assert.ok(realContact.includes('function stopOnVehicleContact'));
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const y=8349455,x=7896244;
const tile=world.at(x,y);
assert.equal(tile.key,241552484);
const v={x,y,angle:0,style:'sedan'};
const foot=(d,id='walker-a',kind='pedestrian')=>({x:x+box.halfLength+7+d,y,c:1,s:0,halfLength:7,halfWidth:7,id,kind,level:'surface'});
const box={...roadVehicleFootprint(v),level:'surface'};
assert.ok(box.halfLength>0);
for(const q of [box,foot(2),foot(7)])assert.equal(onRoad(tile,q.x,q.y),true);
const makeFixture=()=>new Function('x','y','box','createRoadContactEpisodes','roadVehicleContact',`
 const world63OwnerPlay=true,bodyYaw=0;
 const messages=[],events=[],roadBodies=[],roadWalkers=[];
 const roadContactEpisodes=createRoadContactEpisodes();
 const driverBody=(a,b)=>({...box,x:a,y:b});
 const tell=m=>messages.push(m);
 const canvas={dispatchEvent:e=>events.push(e)};
 class CustomEvent{constructor(type,{detail}){Object.assign(this,{type,detail})}}
 let t,throttle=0,yawRate=0,brakeUntil=0,contactUntil=0,trafficContact,contactSequence=0;
 const performance={now:()=>t};
 `+realContact+`
 return {sample(now,body){
   t=now;throttle=50;yawRate=1;roadWalkers.splice(0,1,body);
   const hit=carContactAt(x+4,y,0);
   if(hit)stopOnVehicleContact(hit);
   return {blocked:hit===body,throttle,yawRate,brakeUntil,count:events.length,messages:messages.length,
     key:trafficContact?.key,x,y};
 },events};
`)(x,y,box,createRoadContactEpisodes,roadVehicleContact);
// Movements are synthetic other-actor frames; road, car hull, sweeps and stop
// code are the real R134 routines. No actual vehicle or character is moved.
test('same pedestrian: consecutive contacts block, edge jitter is quiet, true clearance re-arms',()=>{
 const fixture=makeFixture(),close=foot(2),clear=foot(6.25);
 const hull={...box,halfLength:box.halfLength+6,halfWidth:box.halfWidth+6};
 assert.equal(stationaryRoadOverlap(hull,close),true);
 assert.equal(stationaryRoadOverlap(hull,clear),false);
 const inputs=[[0,close],[25,close],[60,clear],[100,close],[160,clear],[500,close],[525,foot(2,'walker-b')]];
 const seen=inputs.map(q=>fixture.sample(...q));
 assert.deepEqual(seen.map(s=>s.blocked),[true,true,false,true,false,true,true]);
 assert.deepEqual(seen.map(s=>s.throttle),[0,0,50,0,50,0,0]);
 assert.deepEqual(seen.map(s=>s.yawRate),[0,0,1,0,1,0,0]);
 assert.deepEqual(seen.map(s=>s.brakeUntil),[420,445,445,520,520,920,945]);
 assert.ok(seen.every(s=>s.x===x&&s.y===y));
 assert.deepEqual(seen.map(s=>s.count),[1,1,1,1,1,2,3]);
 assert.deepEqual(seen.map(s=>s.messages),[1,1,1,1,1,2,3]);
 assert.equal(seen[3].key,seen[0].key);
 assert.ok(fixture.events.every(v=>v.type==='xile:local-vehicle-contact'&&v.detail.kind==='pedestrian'));
});
test('other vehicle feedback retains the immediately rearmed episode',()=>{
 const fixture=makeFixture(),car=foot(2,'other-a','car');
 const clear=foot(7,car.id,car.kind);
 assert.equal(fixture.sample(600,car).count>=1,true);
 const was=fixture.events.length;
 assert.equal(fixture.sample(625,clear).blocked,false);
 assert.equal(fixture.sample(650,car).count,was+1);
 assert.equal(fixture.events.at(-1).detail.kind,'car');
});
