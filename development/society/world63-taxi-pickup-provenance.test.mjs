import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifyTaxiRegistrationProvenance } from './world63-taxi-pickup-provenance.mjs';
import { readOfficialTaxiPickupDirectory } from './world63-taxi-pickup-directory.mjs';

// R137 city2d-hubs.js / city2d-territories.js: 喜乐西站 is 高铁 in 喜乐城, not a taxi point.
const city='YD-XL-XLC',sourceRow=['喜乐西站',59,-1,1,'高铁',0]; // original atlas inputs, NOT world coordinates
const realRail={id:'r137:xile-west',name:sourceRow[0],kind:'rail-terminal',cityId:city,mode:sourceRow[4]};
const prepared={source:'isolated-curb-registry',synthetic:true,id:'isolated:curb',kind:'taxi-pickup-curb',
 permit:'public-passenger-pickup',active:true,proofRef:'isolated:survey',cityId:'fixture:city',
 placeId:'fixture:public-door',roadId:'fixture:road',foot:{x:26,y:24,layer:0},topologyRevision:'fixture:topo',validFrom:1,validUntil:30};
const road={id:prepared.roadId,cityId:prepared.cityId,topologyRevision:'fixture:topo',declaredUse:'taxi-pickup-curb',
 walkingSurface:'roadside-footway',walkingConnection:true,motorLane:false,busOnly:false,platform:false,
 vehicleStopAllowed:true,foot:prepared.foot};
const fixture=(row=prepared,roadRow=road,more={})=>verifyTaxiRegistrationProvenance({id:row.id},
 {at:10,isolated:true,topologyRevision:'fixture:topo',readRegistration:()=>row,readRoad:()=>roadRow,...more});
test('A true R137 high-speed rail station is not a municipal taxi curb and never queries the road producer',()=>{
 assert.equal(verifyTaxiRegistrationProvenance({id:realRail.id,kind:'taxi-pickup-curb',foot:prepared.foot},
  {at:10,topologyRevision:'r137:map',readRegistration:()=>realRail,readRoad:()=>assert.fail('rail is not a curb')}),null);
});
test('City-matching parked/bus-only roadway does not make a pickup registration',()=>{
 for(const fields of [{busOnly:true},{platform:true},{motorLane:true},{vehicleStopAllowed:false},
  {walkingConnection:false},{declaredUse:'public-parking'}])assert.equal(fixture(prepared,{...road,...fields}),null);
});
test('Exactly matching synthetic registry proof and road evidence yields a labeled synthetic candidate',()=>{
 const result=fixture();assert.equal(result.synthetic,true);assert.equal(result.cityId,prepared.cityId);
 assert.deepEqual(result.foot,prepared.foot);assert.ok(!('proofRef' in result));
});
test('Same point but wrong city, road, topological version or road level fails closed',()=>{
 for(const fields of [{cityId:'YD-XL-XLC'},{id:'a:road'},{topologyRevision:'new:map'},
  {foot:{...road.foot,layer:1}},{foot:{...road.foot,x:31}}])assert.equal(fixture(prepared,{...road,...fields}),null);
});
test('Stale permit, missing proof, mismatching registry id or a guessed point cannot be authorized',()=>{
 for(const fields of [{validUntil:10},{proofRef:''},{kind:'bus-stop'},{permit:'parking-only'},
  {source:'client-map-label'}])assert.equal(fixture({...prepared,...fields}),null);
 assert.equal(verifyTaxiRegistrationProvenance({id:'guessed:other',foot:prepared.foot},
  {at:10,isolated:true,topologyRevision:prepared.topologyRevision,readRegistration:()=>prepared,readRoad:()=>road}),null);
});
test('Synthetic candidate cannot populate the official v0 map directory',()=>{
 assert.equal(fixture(prepared,road,{isolated:false}),null);
 assert.equal(readOfficialTaxiPickupDirectory({rows:[fixture()]}).state,'not-connected');
});
