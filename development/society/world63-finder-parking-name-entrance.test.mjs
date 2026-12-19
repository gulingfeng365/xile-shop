import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay,freightPickupCounter} from '../../site/city2d-depot-bays.js';
import {fleetPlate} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const me={caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000}};
const title=activeDepotTitle({now:15000,me},i=>i===0),auth=()=>title;
assert.ok(title?.key);
import {pickupDoorPoint,vehicleDoor,clearDriveHull} from '../../site/city2d-drive-ground.js';
test('registered vehicle finder versus named existing pickup counter',t=>{
 const p=chooseRegisteredDepotBay(world,title).pickup;
 assert.ok(p?.door);
 const tile=world.at(p.x,p.y);
 const counter=freightPickupCounter(world,'district-0-8');
 assert.ok(counter);
 const guard={halfWidth:models.sedan[1],walkable:(x,y)=>!blocker('street',x,y,world,true),clear:(x,y,a)=>clearDriveHull(world,models.sedan,x,y,a)};
 const landing=pickupDoorPoint(p,...counter.point,guard);
 assert.deepEqual(landing,p.door);
 assert.ok(vehicleDoor(p,landing.x,landing.y,guard));
 assert.ok(!vehicleDoor(p,...counter.point,guard),'the building counter must not count as the car door');
 assert.ok(!vehicleDoor(p,p.x,p.y,guard),'car center is not a safe arrival footpoint');
 t.diagnostic(JSON.stringify({tile:tile.key,area:tile.area,title:counter.name,counter:counter.point,source:p.source,p:[p.x,p.y,p.heading],landing}));
});