import test from 'node:test';
import assert from 'node:assert/strict';
import {fleet} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {address} from '../site/city2d-jobs.js';
import {depotAprons,heavyDepotAprons} from '../site/city2d-depot-aprons.js';
import {freightApron,heavyFreightApron,heavyFreightApronsAt,chooseRegisteredDepotBay,heavyExitProof} from '../site/city2d-depot-bays.js';
import {clearDriveHull,driveSurface} from '../site/city2d-drive-ground.js';
test('actual national map supports 63 real flatbed pickup yards, retains every old compact apron',()=>{
 const world=expand(region(simulate(0)),0,()=>{}),tow=fleet.findIndex(q=>q[4]==='v-tow'),compact=fleet.findIndex(q=>q[4]==='v-bean'),bus=fleet.findIndex(q=>q[4]==='v-city');
 let flatbed=0,oversized=0;
 for(let city=0;city<63;city++){
  const a=address(city,8),old=freightApron(world,city),depot=world.at(a.i*width,originY(a.j)),original=depotAprons[city];
  assert.ok(old,'old city '+city);assert.equal(old.x,depot.x+original[0]);assert.equal(old.y,depot.y+original[1]);
  assert.equal(chooseRegisteredDepotBay(world,{city,model:compact}).pickup.key,'depot:'+city+':freight-apron');
  const heavy=heavyFreightApron(world,city);assert.ok(heavy,'missing shaped yard '+city);
  const tile=world.at(heavy.x,heavy.y);assert.ok(heavyFreightApronsAt(world,tile).some(p=>p.city===city),'yard needs physically rendered tile');
  assert.equal(driveSurface(tile,heavy.x,heavy.y),'green');
  assert.ok(clearDriveHull(world,models['v-tow'],heavy.x,heavy.y,heavy.heading));
  assert.ok(heavyExitProof(world,heavy.access,heavy.heading,models['v-tow']));
  const q=chooseRegisteredDepotBay(world,{city,model:tow});
  assert.ok(q.ok,'flatbed unable to pick up '+city);assert.equal(q.pickup.key,'depot:'+city+':heavy-freight-apron');assert.ok(q.pickup.door);flatbed++;
  const long=chooseRegisteredDepotBay(world,{city,model:bus});
  if(heavyDepotAprons[city][7]===122){assert.ok(long.ok,'surveyed oversize yard rejected '+city);oversized++}else assert.equal(long.ok,false);
  const reserved=chooseRegisteredDepotBay(world,{city,model:tow},{reserved:[q.reservedFootprint]});assert.equal(reserved.ok,false);
 }
 assert.equal(flatbed,63);assert.equal(oversized,13);
 console.log({cities:63,flatbed,oversized,unchangedCompact:63,realDoorAndExitProof:63,duplicateReserveDenied:63})
});
