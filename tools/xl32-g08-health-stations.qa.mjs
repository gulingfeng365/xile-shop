// The clinic rehearsal is still confined to its single authorized unit.
// This test checks identical map layouts without enrolling other districts.
import assert from 'node:assert/strict';
import {healthTeam,healthSite,healthRoom} from '../development/society/world63-health-service-plan.mjs';
import {pilotSceneMap} from '../development/society/world63-occupation-pilot-scene.mjs';
import {address,towns} from '../site/city2d-jobs.js';
const {workplaceSpace,workplaceRoute}=await import(process.env.XILE_WORKPLACE_MODULE??'../development/society/world63-workplace-space.mjs');
const map=pilotSceneMap();
assert.equal(process.env.CITY_NATIONAL,'1');assert.equal(towns.length,63);
let seats=0;
for(let city=0;city<towns.length;city++){
 const plotId=address(city,4).id,unit=workplaceSpace(map,plotId,1);
 assert.equal(unit?.sector,4,plotId);assert.equal(unit.city,city);
 const taken=new Set(),others=[];
 if(city===healthSite.city)assert.equal(unit.room,healthRoom);
 for(const p of healthTeam){
  const spot=unit.stations.find(s=>s.position[0]===p.xy[0]&&s.position[1]===p.xy[1]);
  assert.ok(spot?.roles.includes(p.roleKey),plotId+' '+p.roleKey);
  assert.equal(taken.has(spot.id),false);
  assert.equal(spot.capacity,1);
  if(city===healthSite.city){
   const from={room:unit.room,position:p.roleKey==='base:0'?unit.landing:[420,250]};
   const route=workplaceRoute(map,{plotId,floor:1,from,target:spot.id,others});
   assert.deepEqual(route?.pts.at(-1),p.xy);
  }
  others.push({room:unit.room,position:spot.position});
  taken.add(spot.id);seats++;
 }
 if(city===healthSite.city){
  const wait=unit.stations.find(s=>s.key==='waiting');
  const route=workplaceRoute(map,{plotId,floor:1,from:{room:unit.room,position:unit.landing},target:wait.id,others});
  assert.deepEqual(route?.pts.at(-1),[420,290]);
 }
}
console.log({cities:towns.length,mappedStaffPoints:seats,staffRoutes:healthTeam.length,patientRoutes:1,hires:0});
