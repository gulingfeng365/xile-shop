import test from 'node:test';
import assert from 'node:assert/strict';
import {streetCar} from '../site/city2d-fleet.js';
import {areaAt,residentsAt} from '../site/city2d-atlas.js';
import {industries,towns} from '../site/city2d-jobs.js';
import {national} from '../site/city2d-grid.js';

test('ordinary road vehicles retain one resolvable owner across paint lanes',()=>{
 const exempt=new Set(['v-coach','v-taxibus','v-crane','v-repair','v-water','v-sweep','v-cycle','v-patrol','v-police','v-med']);
 const types=new Set(),cities=new Set();
 for(let seed=-10000;seed<10000;seed++){
  const {shape,owner}=streetCar(seed);
  assert.deepEqual(streetCar(seed,5).owner,owner);
  if(exempt.has(shape)){assert.equal(owner,null);continue}
  assert.ok(owner&&towns[owner.city]);
  types.add(owner.kind);cities.add(owner.city);
  if(owner.kind==='household'){
   const {i,j,family}=owner,area=areaAt(i,j);
   assert.equal(area.city,owner.city);
   assert.equal(residentsAt(area,i,j,0).filter(r=>r.family===family&&r.home===i).length,3);
   assert.ok(!('firm' in owner))
  }else{
   const sector=owner.firm%12;
   assert.ok(industries[sector]);
   assert.equal(Math.floor(owner.firm/12),owner.city);
   assert.equal(owner.kind,[4,5].includes(sector)?'institution':'enterprise');
   assert.ok(!('family' in owner))
  }
 }
 assert.equal(types.size,3);
 assert.equal(cities.size,towns.length)
});
test('closed lane after bend drains even when the long crane turns',{skip:!national},async()=>{
 const {run}=await import('./city2d-road-junction.mjs');
 const r=run(10945,15980,25,165,1800000005461,135);
 assert.equal(r.signal,false);
 assert.ok(r.exit>23&&r.maxWait<60,JSON.stringify(r));
 for(const key of ['lost','insideSpawn','stall'])assert.equal(r[key],0,JSON.stringify(r))
});
test('inspection keeps the same owner reference and leaves transit alone',async()=>{
 const {roadVehicleFootprint,inspectableRoadVehicle}=await import('../site/city2d-traffic.js');
 const car={x:100,y:100,shape:'compact',owner:streetCar(1).owner??streetCar(2).owner};
 assert.ok(car.owner);
 const body={...roadVehicleFootprint(car),level:'surface'};
 assert.equal(inspectableRoadVehicle([body],100,120).vehicle.owner,car.owner);
 assert.ok(!('owner' in roadVehicleFootprint({x:10,y:10,bus:true})))
});
