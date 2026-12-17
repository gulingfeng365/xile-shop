import assert from 'node:assert/strict';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {fleet} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';
import {towns} from '../site/city2d-jobs.js';
assert.equal(process.env.CITY_NATIONAL,'1');
assert.equal(towns.length,63);
const world=region(simulate(0));expand(world,0,()=>{});
const largest=[...new Set(fleet.map(x=>x[4]))].sort((a,b)=>models[b][0]-models[a][0]).slice(0,8);
const rows=['sedan','compact','truck',...largest].map(style=>{
 const model=fleet.findIndex(x=>x[4]===style);
 const direct=[],apron=[],around=[],unavailable=[];
 for(let city=0;city<towns.length;city++){
  const result=chooseRegisteredDepotBay(world,{city,model});
  if(result.ok){if(result.pickup.source==='freight-apron')apron.push(city);if(result.pickup.step<=0)direct.push(city);else around.push(city)}
  else unavailable.push(city);
 }
 return {style,vehicleLength:models[style][0]*2,depotOnly:direct.length,total:direct.length+around.length,
  apron,nearbyFallback:around,unavailable}
});
console.log(JSON.stringify({cities:towns.length,simulation:'existing map, seed 0; current freight aprons and road markings, no unverified large vehicle bay',rows},null,2));
