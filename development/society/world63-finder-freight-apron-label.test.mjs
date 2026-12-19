import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,column,width,originY,row} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay,freightPickupCounter} from '../../site/city2d-depot-bays.js';
import {fleetPlate} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {parkingBays} from '../../site/city2d-streets.js';
import {registeredParkedLocations} from '../../site/city2d-depot-title.js';

const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
function part(a,b){const i=src.indexOf(a),j=src.indexOf(b,i+1);assert.ok(i>=0&&j>i);return src.slice(i,j)}
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const me={caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000}};
const scope='a'.repeat(64);
const title=activeDepotTitle({now:15000,me},i=>i===0),auth=()=>title;
assert.ok(title?.key);
import {pickupDoorPoint,clearDriveHull,vehicleDoor} from '../../site/city2d-drive-ground.js';
const after=src.slice(src.indexOf('function guideParkedCar('),src.indexOf('function setCar(on'));
const patchStart=after.indexOf(' // A verified original depot bay');
const patchEnd=after.indexOf('\n setWaypoint(',patchStart);
assert.ok(patchStart>0&&patchEnd>patchStart);
const old=after.slice(0,patchStart)+
 " const name=(depotKey?cityNames[registeredParked.city]+' · 营运车辆 · ':'')+location+' · '+(point.side<0?'左':'右')+'侧车门'+(plate?' · '+plate:'');"+after.slice(patchEnd);
const at=freightPickupCounter(world,'district-0-8');assert.ok(at);
const stock=chooseRegisteredDepotBay(world,title);assert.ok(stock.ok);
const streetGuard={halfWidth:models.sedan[1],
 walkable:(u,v)=>!blocker('street',u,v,world,true),clear:(u,v,a)=>clearDriveHull(world,models.sedan,u,v,a)};
function actualStreetBay(){
 const bay=stock.pickup,xx=column(bay.x),yy=row(bay.y);
 for(let n=1;n<=6;n++)for(let dj=-n;dj<=n;dj++)for(let di=-n;di<=n;di++){
  const tile=world.at((xx+di)*width,originY(yy+dj));
  if(tile?.urbanCity!==0&&tile?.place?.city!==0&&tile?.area!=='喜乐城')continue;
  for(const p of parkingBays(tile)){
   if(p.length<2*models.sedan[0]+8)continue;
   const spot={x:tile.x+p.x,y:tile.y+p.y,heading:p.dir===1?0:Math.PI,source:'marked-street',city:0};
   if(streetGuard.clear(spot.x,spot.y,spot.heading)&&pickupDoorPoint(spot,...at.point,streetGuard))return spot;
  }
 }
}
const make=fn=>new Function('e',`
 const {world,models,pickupDoorPoint,freightPickupCounter,clearDriveHull,blocker,title,column,at}=e;
 const cityNames=['喜乐城'],garage={selected:0},cars=[[0,0,0,0,'sedan']],indoor=()=>false;
 const localRegisteredPlate=k=>k===title.key?title.plate:null;
 const pickupGuard=()=>({walkable:(x,y)=>!blocker('street',x,y,world,true),
  clear:(x,y,a)=>clearDriveHull(world,models.sedan,x,y,a)});
 let waypoint,registeredParked,msg;const setWaypoint=p=>{waypoint=p},tell=s=>{msg=s};
 const [x,y]=at.point;
 ${fn}
 return function(p){
  waypoint=msg=undefined;registeredParked={key:title.key,city:0,model:0,spot:p};
  const ok=guideParkedCar(p,0,title.key);
  return {ok,waypoint,msg};
 };
 `)({world,models,pickupDoorPoint,freightPickupCounter,clearDriveHull,blocker,title,column,at});
const beforeRun=make(old),afterRun=make(after);
test('named real freight-apron only changes label; the original safe door and existing destination action are unchanged',()=>{
 const p=stock.pickup, a=beforeRun(p),b=afterRun(p);
 assert.ok(a.ok&&b.ok);
 const {name,...same}=a.waypoint,{name:newName,...next}=b.waypoint;
 assert.deepEqual(next,same);
 assert.deepEqual([b.waypoint.x,b.waypoint.y],[7895433,8349693]);
 assert.match(name,/^喜乐城 · 营运车辆 · 喜乐城/);
 assert.match(newName,/^喜乐城货运站停车区 · 营运车辆 · 左侧车门/);
 assert.equal(b.msg,a.msg.replace(name,newName));
 assert.ok(src.includes("const locateVehicle=button('定位我的车辆',()=>{\n  finder.close();markRegisteredPickup()\n });"));
 assert.ok(src.includes('const door=vehicleDoor(p,x,y,pickupGuard(index));'));
});
test('same-city real marked street bay and unproved moved pose keep previous area labels',()=>{
 const street=actualStreetBay();
 assert.ok(street&&beforeRun(street).ok);
 assert.deepEqual(afterRun(street),beforeRun(street));
 const parked=registeredParkedLocations();
 parked.put(scope,title.key,{...stock.pickup,x:stock.pickup.x+24});
 const moved=parked.get(scope,title.key);
 assert.ok(moved&&streetGuard.clear(moved.x,moved.y,moved.heading));
 assert.equal(moved.source,undefined);
 assert.ok(beforeRun(moved).ok);
 assert.deepEqual(afterRun(moved),beforeRun(moved));
});
