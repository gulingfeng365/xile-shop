import assert from 'node:assert/strict';
import test from 'node:test';
import {publicBays} from './world63-public-bay-contract.mjs';
const state=()=>({worldRevision:5,source:'official-parking-occupancy-v1',marker:{complete:true,scope:'mall',revision:5},
 inventory:[{bayId:'public-1',scope:'mall',access:'public',active:true},{bayId:'public-2',scope:'mall',access:'public',active:true}],
 parking:[{bayId:'public-2',vehicleId:'opaque-3',status:'parked',committedRevision:4,driver:'private-user',x:144}],
 registry:[{vehicleId:'opaque-3',lifecycle:'in-service',plate:'杏·00001',rentedUntil:0}]});
test('authoritative occupancy discloses only occupied and bay ID; lease expiry does not unpark',()=>{
 const s=state(),before=structuredClone(s);
 assert.deepEqual(publicBays(s),{known:true,bays:[{bayId:'public-1',occupied:false},{bayId:'public-2',occupied:true}]});
 assert.deepEqual(s,before)
});
test('absence of trusted complete snapshot is unknown, not open',()=>{
 for(const mutate of [s=>s.source='society_presence',s=>s.marker.complete=false,s=>s.marker.revision=4,
 s=>s.parking=null,s=>s.registry=[],s=>s.parking[0].committedRevision=6,s=>s.inventory[1].access='household',
 s=>s.parking.push({...s.parking[0],bayId:'public-1'})]){
  const s=state();mutate(s);assert.deepEqual(publicBays(s),{known:false,bays:[]})
 }
});
