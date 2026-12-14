import assert from 'node:assert/strict';
import test from 'node:test';
import {approvedSubdivisionDirectory,MAP_VERSION} from './official-national-station-v2.mjs';
import {packVerifiedStationProof,unpackAuthenticatedStationProof} from './official-station-proof-codec.mjs';
const stationIds=approvedSubdivisionDirectory('nationwide-referendum-only',MAP_VERSION).slice(0,1024).map(x=>x.id);
const plan={mappingVersion:MAP_VERSION,partitionRoot:'a'.repeat(64),stationIds};
const counts={registered:47,yes:13,no:17,blank:0,invalid:0};
test('actual compact proof roundtrips a full 1,024 new-station result in its signed directory',()=>{
 const r={partitionRoot:plan.partitionRoot,stations:stationIds.map(id=>({id,counts}))};
 const x=packVerifiedStationProof(r,plan);
 assert(x.length<9500);assert.deepEqual(unpackAuthenticatedStationProof(x,plan),r);
});
test('never decode a previously frozen proof as a new version or substitute directory or plan',()=>{
 const r={partitionRoot:plan.partitionRoot,stations:[{id:stationIds[0],counts}]};
 const old=packVerifiedStationProof(r,{});assert.deepEqual(unpackAuthenticatedStationProof(old,{}),r);
 assert.throws(()=>unpackAuthenticatedStationProof(old,plan),/partition/);
 const future=packVerifiedStationProof(r,plan);
 assert.throws(()=>unpackAuthenticatedStationProof(future,{}),/version/);
 assert.throws(()=>unpackAuthenticatedStationProof(future,{...plan,partitionRoot:'b'.repeat(64)}),/partition/);
 assert.throws(()=>unpackAuthenticatedStationProof(future,{...plan,stationIds:stationIds.slice(1)}),/directory/);
});
