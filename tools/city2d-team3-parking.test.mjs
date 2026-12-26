import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {wards} from '../site/city2d-atlas.js';
import {models} from '../site/city2d-vehicles.js';
import {streetParkingAccess,clearDriveHull,vehicleDoor} from '../site/city2d-drive-ground.js';
import {onLocalFootway,parkingBays,pedestrianRoadPlace,streetSurface} from '../site/city2d-streets.js';
import {sampleNpcStreetMobility} from '../site/city2d-npc-street-mobility.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));
const core=world.at(...streetStops.home.slice(0,2));
core.stops=streetStops;
expand(world,0,()=>{});
world.syncSites({});
const at=(i,j)=>world.at(i*width+202,originY(j)+160);
const silver=at(9337,11592);
const clearFootway=(x,y)=>!pedestrianRoadPlace(world.at(x,y),x,y)&&!blocker('street',x,y,world,true);
const parkedAccess=(tile,parked,look)=>streetParkingAccess(world,tile,parked,models[look.shape],clearFootway);
const spot=(b,q)=>({x:b.x+q.x,y:b.y+q.y,heading:q.dir===1?0:Math.PI});
const access=(tile,q,model=models.sedan,clear=clearFootway)=>streetParkingAccess(world,tile,spot(tile,q),model,clear);

test('striping, body clearance and curb use the same 44-unit parking width and exclude the core lots',()=>{
 assert.equal(core.key,0);
 assert.deepEqual(parkingBays(core),[]);
 const tile=silver,bays=parkingBays(tile);
 assert.equal(bays.length,2);
 const rects=[],labels=[];
 const c=new Proxy({roundRect:(...a)=>rects.push(a),fillText:(...a)=>labels.push(a)},
  {get:(o,k)=>o[k]??(()=>{})});
 streetSurface(c);
 assert.equal(labels.some(([s])=>s==='P'),false);
 streetSurface(c,tile);
 assert.equal(labels.filter(([s])=>s==='P').length,bays.length);
 for(const {x,y,length} of bays){
  assert.ok(rects.some(([a,b,w,h])=>a===x-length/2&&b===y-22&&w===length&&h===44));
  assert.ok(!parkingBays({...tile,boxes:[...tile.boxes,[x-2,y+19,4,3]]}).some(q=>q.x===x&&q.y===y));
 }
});

test('a real bay requires the right direction, a fitting model and the entire walk from the side door',()=>{
 const bay=parkingBays(silver)[0],point=spot(silver,bay);
 const {door,curb}=access(silver,bay);
 assert.equal(door.x,point.x);
 assert.ok(door.y>point.y+models.sedan[1]+8);
 assert.ok(onLocalFootway(silver,curb.x,curb.y));
 assert.deepEqual(vehicleDoor(point,door.x,door.y,{halfWidth:models.sedan[1],walkable:clearFootway,
  clear:(x,y,a)=>clearDriveHull(world,models.sedan,x,y,a)}),point);
 for(const bad of [{...bay,dir:-1},{...bay,x:bay.x+1},{...bay,y:366}])assert.equal(access(silver,bad),null);
 for(const model of [[64,18],[43,23],[43,-1]])assert.equal(access(silver,bay,model),null);
 assert.equal(access(silver,bay,models.sedan,(x,y)=>y<door.y+4||y>door.y+7),null);
 const other=access(silver,bay,models.sedan,(x,y)=>Math.hypot(x-curb.x,y-curb.y)>4);
 assert.ok(other&&other.curb.x!==curb.x);
});

const integrated=readFileSync(new URL('../site/city2d-npc-street-mobility.js',import.meta.url),'utf8').includes('parkedAccess');
const needsPatch={skip:!integrated&&'apply tools/city2d-team3-npc-bays.patch in an isolated copy'};
const sample=(tile,ms,extra={})=>sampleNpcStreetMobility({tiles:[tile],ms,clearFootway,parkedAccess,...extra});

test('a missing or occupied bay suppresses only that parking animation, including when the car was taken',needsPatch,()=>{
 const held=parkingBays(silver).map(q=>({...spot(silver,q),halfLength:43,halfWidth:18}));
 assert.equal(sample(silver,15000,{occupied:held}).cars.length,0);
 const one=sample(silver,15000,{occupied:[held[0]]}).cars[0];
 assert.ok(one?.selfParked&&one.npcOwned);
 assert.equal(one.x,held[1].x);
 const reply=sample(silver,15000,{stolen:[one.id]});
 assert.equal(reply.cars.length,0);
 const person=reply.people.find(p=>p.npcMobility==='car');
 assert.ok(person&&onLocalFootway(silver,person.x,person.y)&&clearFootway(person.x,person.y));
 const bus={legElapsed:2600,arrivalPhase:60000,route:'test',atStop:'银杏路',nextStop:'大学路东',
  stopped:true,doors:1,footX:core.x+290,footY:core.y+170,doorX:core.x+290,doorY:core.y+175};
 const r=sample(core,15000,{buses:[bus],busPhase:2600});
 assert.equal(r.cars.length,0);
 assert.ok(r.stats.transitWait>0);
 assert.ok(r.people.some(p=>p.npcMobility==='transit'&&p.travel==='候车'&&p.x===bus.footX&&p.y===bus.footY));
});

test('all 63 cities, one entire parking cycle per ward, at two-second intervals',needsPatch,()=>{
 const phases=new Set(),cities=new Set(),bayCities=new Set();
 let n=0,occupied=0,visible=0;
 for(const {i,j,city} of wards){
  cities.add(city);
  const tile=at(i,j),bays=parkingBays(tile);
  for(let ms=0;ms<28000;ms+=2000){
   n++;
   const {cars,people}=sample(tile,ms);
   assert.ok(cars.length<=1);
   for(const car of cars){
    assert.ok(bays.length>0);
    if(!car.selfParked)continue;
    assert.ok(bays.some(q=>car.x===q.x+tile.x&&car.y===q.y+tile.y));
    assert.ok(clearDriveHull(world,models[car.shape],car.x,car.y,car.heading));
    assert.equal(pedestrianRoadPlace(tile,car.x,car.y),null);
    occupied++;bayCities.add(city);
    for(const p of people.filter(p=>p.npcMobility==='car')){
     assert.ok(clearFootway(p.x,p.y));
     assert.ok((p.y-car.y)*Math.cos(car.heading)>=car.halfWidth+8);
     phases.add(p.travel);visible++;
    }
   }
  }
 }
 assert.equal(cities.size,63);
 assert.equal(n,1890*14);
 assert.deepEqual([...phases].sort(),['走向车辆','上车','下车','离开车辆'].sort());
 // Retain all 235 eligible wards (nine parked phases each), not a vacuous
 // pass obtained by removing all local cars or hiding their drivers.
 assert.ok(occupied>=2115&&visible>=1400&&bayCities.size>=52,{occupied,visible});
 console.log({cities:cities.size,n,parked:occupied,visible,bayCities:bayCities.size});
});
