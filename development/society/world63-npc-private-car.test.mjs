import test from 'node:test';
import assert from 'node:assert/strict';
import {npcPrivateCarAtDeparture as resolve} from './world63-npc-private-car.mjs';
const window={validFrom:100,validUntil:300},cid='npc-12';
const data=()=>({authority:'world63-npc-vehicle-registry-v1',worldMs:200,
 actors:[{cid,kind:'npc',status:'active',licenseClass:'private',householdId:'family-9',city:0}],
 memberships:[{cid,householdId:'family-9',canDrive:true,...window}],
 driverGrants:[{cid,householdId:'family-9',vehicleId:'car-15',...window}],
 titles:[{vehicleId:'car-15',ownerType:'household',ownerId:'family-9',status:'registered',city:0,licenseClass:'private',model:'sedan',insuredUntil:300}],
 parking:[{vehicleId:'car-15',bayId:'bay-10',state:'parked',city:0}],
 parkingRights:[{bayId:'bay-10',householdId:'family-9',city:0,...window}]});
test('formally registered car, family permission and its individual car bay are all needed',()=>{
 const d=data();const original=structuredClone(d);
 assert.deepEqual(resolve(d,cid,200),{vehicleId:'car-15',model:'sedan',city:0,bayId:'bay-10'});
 assert.deepEqual(d,original);
 for(const field of ['memberships','driverGrants','titles','parking','parkingRights'])
  assert.equal(resolve({...d,[field]:[]},cid,200),null)
});
test('no player title, expired right/license/insurance, duplicate allocation or remotely parked car',()=>{
 for(const change of [d=>d.actors[0].kind='player',d=>d.actors[0].licenseClass='other',d=>d.actors[0].status='deceased',
 d=>d.titles[0].ownerType='account',d=>d.titles[0].insuredUntil=200,d=>d.parking[0].city=1,
 d=>d.parkingRights[0].validUntil=200,d=>d.driverGrants.push({...d.driverGrants[0]}),
 d=>d.parking.push({...d.parking[0],vehicleId:'car-16'})]){
  const d=data();change(d);assert.equal(resolve(d,cid,200),null)
 }
});
test('no open-page hints, generated NPC, or stale snapshot substitute for verified authority',()=>{
 const d=data();assert.equal(resolve(d,cid,201),null);
 assert.equal(resolve({...d,authority:'scene-trial'},cid,200),null);
 assert.equal(resolve(d,'npc-13',200),null)
});
