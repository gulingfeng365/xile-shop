import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {activeDepotTitle,registeredParkedLocations,ownerVehiclePlate} from '../../site/city2d-depot-title.js';
import {fleet,fleetPlate} from '../../site/city2d-fleet.js';
import {parkingBays,throughLane} from '../../site/city2d-streets.js';
import {clearDriveHull,driveSurface,pickupDoorPoint,vehicleDoor} from '../../site/city2d-drive-ground.js';
import {roadVehicleFootprint,stationaryRoadOverlap,pedestrianVehicleBlocked} from '../../site/city2d-traffic.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {models} from '../../site/city2d-vehicles.js';

const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8'),patches=[["function markRegisteredPickup(model){","function markRegisteredPickup(model,checkLocalApproach=false){"],[" return guideParkedCar(parked.spot,record.model,record.key)\n}\n\nfunction guideParkedCar(p,index=garage.selected,depotKey){"," return guideParkedCar(parked.spot,record.model,record.key,checkLocalApproach)\n}\n\nfunction guideParkedCar(p,index=garage.selected,depotKey,checkLocalApproach=false){"],[" const model=cars[index][4];\n const point=pickupDoorPoint(p,x,y,{...pickupGuard(index),halfWidth:models[model][1]});\n if(!point){tell('这个停车点没有通过检查的步行车门；还不能上车或开始自驾。');return false}\n const tile=world.at(p.x,p.y);"," const model=cars[index][4],guard={...pickupGuard(index),halfWidth:models[model][1]};\n let point=pickupDoorPoint(p,x,y,guard);\n if(!point){tell('这个停车点没有通过检查的步行车门；还不能上车或开始自驾。');return false}\n const tile=world.at(p.x,p.y);\n if(world63OwnerPlay&&checkLocalApproach===true&&depotKey&&Math.hypot(p.x-x,p.y-y)<=180){\n  const own=localRoadBody({...p,style:model,angle:p.heading});\n  const observed=own?roadBodies.filter(b=>!b.level||b.level===own.level):roadBodies;\n  const passable=(u,v)=>guard.walkable(u,v)&&!observed.some(b=>{\n   const a=u-b.x,d=v-b.y;\n   return Math.abs(a*b.c+d*b.s)<=b.halfLength+7&&Math.abs(d*b.c-a*b.s)<=b.halfWidth+7\n  });\n  if(!vehicleDoor(p,point.x,point.y,{...guard,walkable:passable})){\n   const other=pickupDoorPoint(p,x,y,{...guard,walkable:passable});\n   const bodies=own?[...observed,own]:observed;\n   const edge=(a,b,u,v)=>{\n    if(pedestrianVehicleBlocked(bodies,a,b,u,v))return false;\n    const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));\n    for(let i=1;i<=n;i++)if(!passable(a+(u-a)*i/n,b+(v-b)*i/n))return false;\n    return true\n   };\n   const trail=other&&!edge(x,y,other.x,other.y)?findFootPath([x,y],[other.x,other.y],{\n    width:world.w,maxNodes:2400,cell:5,passable,edgePassable:edge\n   }):null;\n   if(!other||trail&&(!trail.length||!edge(...trail.at(-1),other.x,other.y))){\n    tell('车门附近暂时受阻，未标记取车路线。');return false\n   }\n   point=other\n  }\n }"],[" const locateVehicle=button('定位我的车辆',()=>{\n  finder.close();markRegisteredPickup()\n });"," const locateVehicle=button('定位我的车辆',()=>{\n  finder.close();markRegisteredPickup(undefined,true)\n });"]];
let prev=src;
for(const [a,b]of patches.toReversed()){assert.equal(prev.split(b).length,2);prev=prev.replace(b,a)}
const sourcePart=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const spot={x:7892461,y:8347326,heading:0};
const feet=[7892515,8347317.25],tile=world.at(spot.x,spot.y),model=models.sedan;
assert.equal(tile.key,58);
assert.ok(parkingBays(tile).some(p=>tile.x+p.x===spot.x&&tile.y+p.y===spot.y&&p.dir===1));
const near={x:7892461,y:8347291,side:-1},far={x:7892461,y:8347361,side:1};
const scene=(p,level='surface')=>({...roadVehicleFootprint({...p,style:'sedan'}),level,kind:'car'});
const own=scene({...spot,angle:0});
const nextAt={x:spot.x,y:tile.y+throughLane(tile,spot.x-tile.x,1),angle:0};
assert.equal(nextAt.y,8347276);assert.equal(driveSurface(tile,nextAt.x,nextAt.y),'paved');
assert.ok(clearDriveHull(world,model,nextAt.x,nextAt.y,0));assert.ok(clearDriveHull(world,model,spot.x,spot.y,0));
const groundCar=scene(nextAt);
assert.equal(stationaryRoadOverlap(own,groundCar),false);
assert.ok(stationaryRoadOverlap(groundCar,{...near,c:1,s:0,halfLength:7,halfWidth:7}));
assert.ok(!stationaryRoadOverlap(groundCar,{...far,c:1,s:0,halfLength:7,halfWidth:7}));

function app(s,observed,verified=true){
 const gui=sourcePart(s," const locateVehicle=button('定位我的车辆'",' locateVehicle.id=');
 const registered=sourcePart(s,'function registeredTitle(', 'function setCar(');
 const ready=sourcePart(s,'function readyOfficialVehicleDoor(){','function syncOfficialVehicleAction(){');
 return new Function('env',`
 const {world,spot,feet,observed,verified,model,models,title,findFootPath,activeDepotTitle,fleet,ownerVehiclePlate,
  registeredParkedLocations,clearDriveHull,blocker,pickupDoorPoint,vehicleDoor,scene,pedestrianVehicleBlocked}=env;
 let [x,y]=feet,car=false,registeredParked=null,waypoint=null,drivingRegistered=null;
 const cars=fleet,garage={selected:0},world63OwnerPlay=true,cityNames=['喜乐城'];
 const cycleRide=null,cab=null,passage=null,bridgeRide=null,silverRide=null,coastRide=null;
 const scope='e'.repeat(64),society={visualReturnScope:()=>verified?scope:null,tradeSnapshot:()=>title,canDrive:n=>n===0};
 const indoor=()=>false,walkable=(u,v)=>!blocker('street',u,v,world,true);
 const pickupGuard=()=>({halfWidth:model[1],walkable,clear:(u,v,a)=>clearDriveHull(world,model,u,v,a)});
 const parkedLocations=registeredParkedLocations();let roadBodies=observed;
 const localRoadBody=v=>scene(v),chooseRegisteredDepotBay=()=>{throw Error('no resynthesis of this same legal parked car')};
 let closed=0;const finder={close(){closed++}},button=(name,click)=>({name,click});
 const setWaypoint=w=>{waypoint=w},column=x=>Math.floor(x/840),messages=[],tell=s=>messages.push(s);
 `+registered+ready+gui+`
 const permit=registeredTitle();
 assertExpected(permit?.model,0);
 parkedLocations.put(scope,permit.key,spot);
 function assertExpected(value,expected){if(value!==expected)throw Error('vehicle title unavailable')}
 return {button:locateVehicle,markRegisteredPickup,messages,
  state:()=>({marker:waypoint,car,parked:registeredParked?.spot,closed,door:readyOfficialVehicleDoor()}),
  move:(u,v)=>{x=u;y=v},observe:list=>{roadBodies=list}};
 `)({world,spot,feet,observed,verified,model,models,title:{now:15000,me:{caravan:{
  city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000
 }}},findFootPath,activeDepotTitle,fleet,ownerVehiclePlate,registeredParkedLocations,clearDriveHull,blocker,pickupDoorPoint,vehicleDoor,
 scene,pedestrianVehicleBlocked});
}
const asTuple=w=>[w?.x,w?.y,w?.side];
test('same registered parked car uses the reachable opposite door when the nearer one is occupied',()=>{
 const old=app(prev,[groundCar]),next=app(src,[groundCar]);
 old.button.click();next.button.click();
 assert.deepEqual(asTuple(old.state().marker),asTuple(near));
 const result=next.state();assert.deepEqual(asTuple(result.marker),asTuple(far));
 assert.equal(result.car,false);assert.equal(result.door,false);assert.equal(result.closed,1);assert.deepEqual(result.parked,spot);
 next.move(far.x,far.y);
 assert.equal(next.state().door,true,'ordinary drive UI appears only after reaching the existing door');
 assert.equal(next.state().car,false,'navigation never enters automatically');
});
test('clear or explicitly different-level door remains unchanged; unrelated caller is not opted in',()=>{
 for(const actors of [[],[scene(nextAt,'underpass')]]){
  const f=app(src,actors);f.button.click();assert.deepEqual(asTuple(f.state().marker),asTuple(near));
 }
 const f=app(src,[groundCar]);f.markRegisteredPickup();assert.deepEqual(asTuple(f.state().marker),asTuple(near));
});

test('no route when both physical doors are occupied; clearing the same scene restores the original nearest door',()=>{
 let blockedPair=null;
 for(const style of ['sedan','compact'])for(const angle of [0,Math.PI/4,Math.PI/2,-Math.PI/4]){
  for(let dx=-40;dx<=40&&!blockedPair;dx+=4)for(let dy=34;dy<=78&&!blockedPair;dy+=2){
   const p={x:spot.x+dx,y:spot.y+dy,angle,style};
   if(!clearDriveHull(world,models[style],p.x,p.y,angle))continue;
   const q={...roadVehicleFootprint(p),level:'surface',kind:'car'};
   if(stationaryRoadOverlap(own,q)||stationaryRoadOverlap(groundCar,q)||
      !stationaryRoadOverlap(q,{...far,c:1,s:0,halfLength:7,halfWidth:7}))continue;
   const f=app(src,[groundCar,q]);f.button.click();
   if(!f.state().marker)blockedPair=f;
  }
 }
 assert.ok(blockedPair,'a second legal opposing hull can temporarily close this door');
 assert.ok(blockedPair.messages.some(t=>t.includes('暂时受阻')));
 blockedPair.observe([]);blockedPair.button.click();assert.deepEqual(asTuple(blockedPair.state().marker),asTuple(near));
});
test('a title without current map scope yields neither marker nor drive affordance',()=>{
 const f=app(src,[groundCar],false);f.button.click();
 assert.equal(f.state().marker,null);assert.equal(f.state().door,false);assert.equal(f.state().car,false);
});
