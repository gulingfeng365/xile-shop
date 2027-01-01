import {strict as assert} from 'node:assert';
import * as T from '../../../site/three-walk/vendor/three.module.min.js';
import {mountVehicleFleet,VEHICLE_TYPES} from '../../../site/three-walk/vehicle-fleet.js';

assert.deepEqual(VEHICLE_TYPES,['sedan','hatchback','suv','van','bus']);
const scene=new T.Scene();
const fleet=mountVehicleFleet(scene);
assert.equal(fleet.parked.length,6);
assert.equal(fleet.traffic.length,2);
assert.ok(scene.children.length>=8);
const before=fleet.traffic[0].group.position.z;
fleet.update(12_000);
assert.notEqual(fleet.traffic[0].group.position.z,before);
fleet.setNight(.8);
assert.ok(fleet.parked[0].userData.lamps[0].material.emissiveIntensity>0);
fleet.dispose();
assert.equal(scene.children.length,0);
console.log('vehicle fleet tests passed');
