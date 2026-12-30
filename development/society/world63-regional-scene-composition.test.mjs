import assert from 'node:assert/strict';
import {test} from 'node:test';
import {regionalEvidenceConfig,regionalSceneReader} from './world63-regional-scene-composition.mjs';

test('regional evidence switches are explicit and unknown values fail closed',async()=>{
 assert.deepEqual(regionalEvidenceConfig({}),{parking:false,commuters:false});
 assert.deepEqual(regionalEvidenceConfig({WORLD63_REGION_PARKING_EVIDENCE:'r78-approved-v1'}),{parking:true,commuters:false});
 assert.deepEqual(regionalEvidenceConfig({WORLD63_REGION_COMMUTER_EVIDENCE:'city0-roster-v1'}),{parking:false,commuters:true});
 assert.deepEqual(regionalEvidenceConfig({WORLD63_REGION_COMMUTER_EVIDENCE:'city0-roster-v2'}),{parking:false,commuters:2});
 assert.equal(regionalEvidenceConfig({WORLD63_REGION_PARKING_EVIDENCE:'true'}),null);
 assert.equal(regionalEvidenceConfig({WORLD63_REGION_COMMUTER_EVIDENCE:'all'}),null);
 let reads=0;
 const read=regionalSceneReader({WORLD63_REGION_PARKING_EVIDENCE:'true'},null,()=>{reads++;return {}});
 assert.equal(await read({}),null);assert.equal(reads,0);
});
test('extra positive evidence partitions cannot fill missing trusted external coverage',async()=>{
 const key={epoch:'world:1',revision:1,worldVersion:1,worldMs:20,motionMs:20,vehicleId:null};
 const external=async()=>({...key,version:2,coverage:{vehicles:true},vehicles:[]});
 for(const config of [{},{WORLD63_REGION_PARKING_EVIDENCE:'r78-approved-v1'},{
   WORLD63_REGION_PARKING_EVIDENCE:'r78-approved-v1',WORLD63_REGION_COMMUTER_EVIDENCE:'city0-roster-v1'},{WORLD63_REGION_COMMUTER_EVIDENCE:'city0-roster-v2'}]){
  const env={...config,XILE_DB:{prepare(){throw Error('partial coverage must not reach database')}}};
  const read=regionalSceneReader(env,{at(){}},external);
  assert.equal(await read(key),null);
 }
});
