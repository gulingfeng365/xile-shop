import {test} from 'node:test';import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleet} from '../../site/city2d-fleet.js';
import {roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {projectVerifiedRegionalParkedHull,formalRegionalSweepAuthority,formalRegionalSweepCells} from './world63-formal-regional-sweep-provider.mjs';
test('existing real canonical map and registered parked title yield exact body geometry, reject corrupt driving and unverified title',()=>{
 const map=expand(region(simulate(0)),0,()=>{}),model=fleet.findIndex(v=>v[4]==='v-bean'),bay=chooseRegisteredDepotBay(map,{city:0,model});
 assert.equal(bay.ok,true,JSON.stringify(bay));const {x,y,heading}=bay.pickup,p={x:Math.round(x),y:Math.round(y),angle:heading},rect=[p.x-320,p.y-320,p.x+320,p.y+320],car={city:0,model,vehicleParking:{status:'parked',revision:1,pose:p}},row={entity_id:'fixture-registered-holder',revision:3,car:JSON.stringify(car)};
 const h=projectVerifiedRegionalParkedHull(row,{map},rect,formalRegionalSweepAuthority);assert.deepEqual(h,{...roadVehicleFootprint({...p,style:fleet[model][4]}),level:'surface'});
 assert.equal(projectVerifiedRegionalParkedHull(row,{map},rect,Symbol('untrusted')),null);
 for(const change of [{...car,vehicleParking:{...car.vehicleParking,status:'driving'}},{...car,vehicleParking:{...car.vehicleParking,pose:{...p,x:0,y:0}}},{...car,vehicleParking:{...car.vehicleParking,revision:0}}])assert.equal(projectVerifiedRegionalParkedHull({...row,car:JSON.stringify(change)},{map},rect,formalRegionalSweepAuthority),null);
});

test('actual generated geographic map integer cell keys normalize exactly; duplicate/negative/malformed IDs fail closed',()=>{
 const map=expand(region(simulate(0)),0,()=>{}),model=fleet.findIndex(v=>v[4]==='v-bean'),bay=chooseRegisteredDepotBay(map,{city:0,model});assert.equal(bay.ok,true);
 const {x,y}=bay.pickup,rect=[x-320,y-320,x+320,y+320],keys=formalRegionalSweepCells(map,rect);assert.ok(keys?.length>1,JSON.stringify({x,y,keys}));assert.ok(keys.every(k=>/^\d+$/.test(k)));assert.deepEqual(keys,[...new Set(keys)].sort());
 assert.equal(formalRegionalSweepCells({at(){return {key:1}}},rect),null);assert.equal(formalRegionalSweepCells({at(){return {key:-1}}},rect),null);assert.equal(formalRegionalSweepCells({at(){return {key:1.5}}},rect),null);
});
