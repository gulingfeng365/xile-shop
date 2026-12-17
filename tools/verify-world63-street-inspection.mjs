import assert from 'node:assert/strict';
import {roadVehicleFootprint,inspectableRoadVehicle} from '../site/city2d-traffic.js';
const shape=(x,y,angle=0,level='surface',others={})=>({...roadVehicleFootprint({x,y,angle,shape:'sedan',...others}),level,...others});
const hospital=shape(80,0,Math.PI/2,'surface',{shape:'v-med'});
const car=shape(135,0),bus=shape(220,0,0,'surface',{bus:true});
const tunnel=shape(0,30,0,'underpass');
assert.equal(inspectableRoadVehicle([bus,car,hospital,tunnel],0,0)?.vehicle,hospital);
assert.ok(inspectableRoadVehicle([hospital],0,0)?.distance>58);
assert.equal(inspectableRoadVehicle([car,hospital,tunnel],20,0,()=>false),null);
assert.equal(inspectableRoadVehicle([car,tunnel],0,0),null);
assert.equal(inspectableRoadVehicle([bus],100,0)?.vehicle,bus,'bus reach is measured to the bumper, not center');
assert.equal(inspectableRoadVehicle([hospital],NaN,0),null);
const resolved=inspectableRoadVehicle([hospital],0,0,(u,v,b)=>{
 assert.equal(b,hospital);assert.ok(Math.abs(v)<1e-8);assert.ok(u>58&&u<65);return true
});
assert.equal(resolved.vehicle,hospital);
console.log('Actual actor list only; rotated, reachable outer edge; no tunnel selection, no interaction through blocked approach.');
