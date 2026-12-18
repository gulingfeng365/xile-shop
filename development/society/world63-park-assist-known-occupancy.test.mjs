
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {parkingBays} from '../../site/city2d-streets.js';
import {clearDriveHull,sweptDriveGround} from '../../site/city2d-drive-ground.js';
import {roadVehicleContact,roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {fleetPlate} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const source=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf('function stopParking(){'), end=source.indexOf("$('parkAssist').onclick=parkAssist;",start);
const scope=source.slice(start,end);
const before=" if(!next){tell('前方街区没有合适的车位。');return}\n parking={...next,start:y};",after=" if(!next){tell('前方街区没有合适的车位。');return}\n if(world63OwnerPlay){\n  const body=localRoadBody({...next,style:cars[garage.selected][4],angle:next.d>0?0:Math.PI});\n  if(body&&roadBodies.some(other=>other.kind==='car'&&!other.selfParked&&other.level===body.level&&stationaryRoadOverlap(body,other))){\n   tell('目标车位当前被车辆占用，未开始泊车。');return\n  }\n }\n parking={...next,start:y};";
assert.equal(scope.split(after).length,2);
const published=scope.replace(after,before);
const build=(sx,sy,yaw,initial,version='next',late=null)=>new Function('deps',`
 const {sx,sy,yaw,initial,late,world,models,parkingBays,clearDriveHull,sweptDriveGround,roadVehicleContact,roadVehicleFootprint,stationaryRoadOverlap}=deps;
 let x=sx,y=sy,bodyYaw=yaw,heading=yaw,parking=null,roadTrip=null,car=true,reverse=false,throttle=0,wheelTurn=0,wheelRoll=0;
 const width=840,world63OwnerPlay=true,garage={selected:0,distance:0},cars=[['海蓝轿车',0,0,0,'sedan']];
 const tell=t=>messages.push(t),messages=[],canvas={dataset:{}},drivingDashboard=null,metresFor=v=>v/24;
 const roadBodies=[...initial],roadWalkers=[];
 const inTunnel=()=>false;
 const el={textContent:''};const $=()=>el;
 let terminal=null,contact=null,selected=null;
 const actualBody=(x,y,a)=>({...roadVehicleFootprint({x,y,angle:a,style:'sedan'}),level:'surface',kind:'car'});
 const localRoadBody=v=>({...roadVehicleFootprint(v),level:'surface',kind:'car'});
 const clearRoad=(x,y,a)=>clearDriveHull(world,models.sedan,x,y,a);
 const carContactAt=(a,b,yaw)=>roadVehicleContact(roadBodies,actualBody(x,y,bodyYaw),actualBody(a,b,yaw),{ignoreSelfParked:true});
 const stopOnVehicleContact=q=>{contact=q;};
 const setCar=v=>{car=v;terminal={x,y,yaw:heading};};
 `+(version==='published'?published:scope)+`
 parkAssist();selected=parking&&{x:parking.x,y:parking.y};
 for(let i=0;i<600&&parking;i++){if(late&&i===12)roadBodies.push(late);rollIntoBay(0.025);}
 return {selected,terminal,contact,car,messages,feet:[x,y],distance:garage.distance};
 `)({sx,sy,yaw,initial,late,world,models,parkingBays,clearDriveHull,sweptDriveGround,roadVehicleContact,roadVehicleFootprint,stationaryRoadOverlap});

const x=7892122,y=8346716,heading=0;
const bay={x:7892461,y:8346766,d:1};
const tile=world.at(bay.x,bay.y);
assert.equal(tile.key,241469163);
assert.ok(parkingBays(tile).some(p=>p.dir===1&&p.x+tile.x===bay.x&&p.y+tile.y===bay.y));
assert.ok(Math.hypot(bay.x-x,bay.y-y)<410);
const title=activeDepotTitle({now:19200,me:{caravan:{city:0,model:0,purchased:18000,insuredUntil:25000,plate:fleetPlate(0,41)}}},()=>true);
assert.equal(title?.model,0);
const shape=roadVehicleFootprint({...bay,angle:0,style:'sedan'});
const same={...shape,kind:'car',level:'surface',depotKey:'different-sedan-instance'};
test('known same-level occupied authored bay rejects before moving, without jumping to the next bay',()=>{
 const original=build(x,y,heading,[same],'published'),next=build(x,y,heading,[same]);
 assert.deepEqual(original.selected,{x:bay.x,y:bay.y});
 assert.ok(original.distance>0);assert.equal(original.contact,same);assert.equal(original.car,true);
 assert.equal(next.selected,null);assert.equal(next.contact,null);assert.equal(next.car,true);
 assert.deepEqual(next.feet,[x,y]);assert.equal(next.distance,0);
 assert.deepEqual(next.messages,['目标车位当前被车辆占用，未开始泊车。']);
});
test('unoccupied or explicitly different-level body preserves the entire original maneuver',()=>{
 const free=build(x,y,heading,[],'published');
 assert.deepEqual(free.terminal,{x:bay.x,y:bay.y,yaw:0});assert.equal(free.car,false);
 assert.deepEqual(build(x,y,heading,[]),free);
 assert.deepEqual(build(x,y,heading,[{...same,level:'underpass'}]),free);
});
test('vehicle that arrives during the original maneuver is still blocked by the identical sweep',()=>{
 const original=build(x,y,heading,[],'published',same),next=build(x,y,heading,[],'next',same);
 assert.equal(original.contact,same);assert.equal(original.car,true);assert.equal(original.terminal,null);
 assert.deepEqual(next,original);
});