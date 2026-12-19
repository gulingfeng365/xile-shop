import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {readOfficialTaxiPickupDirectory,readSyntheticTaxiPickupDirectory} from './world63-taxi-pickup-directory.mjs';

const foot={x:20,y:24,layer:0};
const place={id:'fixture:door',name:'合成公共门口（非真实地点）',public:true,closed:false,layer:0};
const row={id:'fixture:curb',placeId:place.id,foot,topologyRevision:'topo:1',synthetic:true,
 enabled:true,use:'both',validFrom:10,validUntil:20,price:123,vehicleId:'must-not-copy'};
const frame={foot,placeId:place.id,topologyRevision:'topo:1',sameLevel:true,publicWalkingConnection:true,
 surface:'roadside-footway',motorLane:false,lawfulVehicleCurb:true,blocked:false};
const deps={at:10,topologyRevision:'topo:1',findPublicPlace:()=>place,inspectAccess:()=>frame};
const read=(rows=[row],overrides={})=>readSyntheticTaxiPickupDirectory(rows,{...deps,...overrides});

test('official list is empty regardless of injected data; no callback is used',()=>{
 assert.deepEqual(readOfficialTaxiPickupDirectory({...deps,rows:[row],inspectAccess:()=>assert.fail()}),
  {state:'not-connected',points:[]});
});

test('explicit synthetic registration projects only location metadata',()=>{
 assert.deepEqual(read(),{state:'synthetic-locations-only',synthetic:true,points:[
  {id:row.id,placeId:place.id,name:place.name,use:'both',foot,validUntil:20,synthetic:true}
 ]});
});

test('before opening, at expiry, revoked, unmarked, and duplicate registrations all fail closed',()=>{
 for(const now of [9,20,21])assert.equal(read([row],{at:now}).points.length,0);
 for(const rows of [[{...row,enabled:false}],[{...row,synthetic:false}],[row,{...row,enabled:false}],
  [{...row,validUntil:Infinity}],[{...row,topologyRevision:'topo:0'}]])
  assert.equal(read(rows).points.length,0);
});

test('road lane, different layer/point, blocked, stale, or unverified curb reject',()=>{
 for(const mismatch of [{motorLane:true},{surface:'vehicle-lane'},{sameLevel:false},{foot:{...foot,layer:-1}},
  {foot:{...foot,x:21}},{blocked:true},{topologyRevision:'topo:0'},{placeId:'fixture:another'},
  {publicWalkingConnection:false},{lawfulVehicleCurb:false},{lawfulVehicleCurb:undefined}])
  assert.equal(read([row],{inspectAccess:()=>({...frame,...mismatch})}).points.length,0);
});

test('private, closed, wrong, or missing public reference and geometry exceptions do not leak points',()=>{
 for(const mismatch of [{public:false},{id:'fixture:mismatch'},{closed:true},{layer:-1}])
  assert.equal(read([row],{findPublicPlace:()=>({...place,...mismatch})}).points.length,0);
 assert.equal(read([row],{findPublicPlace:()=>null}).points.length,0);
 assert.equal(read([row],{inspectAccess:()=>{throw Error('survey failed')}}).points.length,0);
});
