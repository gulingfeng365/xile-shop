import test from 'node:test';
import assert from 'node:assert/strict';
import {
 VEHICLE_CONDITION,
 VEHICLE_DURABILITY_MAX,
 collisionDurabilityLoss,
 normalizeVehicleDurability,
 reduceVehicleDurability,
 vehicleConditionTier
} from '../site/city2d-vehicle-durability.js';

test('legacy vehicle records without durability fields default to a full intact body',()=>{
 assert.deepEqual(normalizeVehicleDurability(),{
  durability:VEHICLE_DURABILITY_MAX,
  maxDurability:VEHICLE_DURABILITY_MAX,
  conditionTier:VEHICLE_CONDITION.intact
 });
 const legacy=normalizeVehicleDurability({plate:'TEST-1',model:2});
 assert.equal(legacy.plate,'TEST-1');
 assert.equal(legacy.durability,100);
 assert.equal(legacy.conditionTier,'intact');
 const fromCondition=normalizeVehicleDurability({condition:42});
 assert.equal(fromCondition.durability,42);
 assert.equal(fromCondition.conditionTier,'damaged');
 assert.equal(vehicleConditionTier(0),'broken-down');
 assert.equal(vehicleConditionTier(69),'damaged');
 assert.equal(vehicleConditionTier(70),'intact');
});

test('collision durability decreases monotonically with impact speed and never drops below 0',()=>{
 const speeds=[0,8,16,24,40,55,80,120,200];
 let previous=0;
 for(const speed of speeds){
  const loss=collisionDurabilityLoss(speed);
  assert.ok(loss>=previous,JSON.stringify({speed,loss,previous}));
  previous=loss;
 }
 assert.equal(collisionDurabilityLoss(0),0);
 assert.ok(collisionDurabilityLoss(80)>collisionDurabilityLoss(20));
 assert.ok(collisionDurabilityLoss(40,2)>collisionDurabilityLoss(40,1));

 let car=normalizeVehicleDurability({id:'legacy-car'});
 let last=car.durability;
 for(const speed of [12,18,30,48,90,140]){
  car=reduceVehicleDurability(car,{speed,severity:1.2});
  assert.ok(car.durability<=last);
  assert.ok(car.durability>=0);
  last=car.durability;
 }
 const wreck=reduceVehicleDurability({durability:3},{speed:400,severity:4});
 assert.equal(wreck.durability,0);
 assert.equal(wreck.conditionTier,'broken-down');
 const stillZero=reduceVehicleDurability(wreck,{speed:90});
 assert.equal(stillZero.durability,0);
 assert.equal(stillZero.conditionTier,'broken-down');
 assert.equal(reduceVehicleDurability({condition:100},{speed:-20}).durability,100);
});
