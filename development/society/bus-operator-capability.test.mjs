import assert from 'node:assert/strict';
import test from 'node:test';
import {federalAvenueBus} from '../../site/city2d-federal-bus.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {compilePhysicalBus,compiledPhysicalBusAt} from '../../site/city2d-physical-bus.js';
import {create} from './model.mjs';
import {makeBusOperatorCapabilityReader} from './bus-operator-capability.mjs';

const routeId=federalAvenueBus.key;
const empty={worldNowMs:150,grants:[],firms:[]};
const port=snapshot=>makeBusOperatorCapabilityReader({officialCityBusRoutes:[federalAvenueBus],readVerifiedAuthority:async()=>snapshot});
// Explicit hypothetical verified records to exercise the adapter contract.
// These are not seed data, claimed operators or enqueued approvals.
const grant={id:'test-only-grant',routeId,cityId:0,firmId:'test-only-firm',fromMs:100,untilMs:200,revokedMs:null};
const firm={id:grant.firmId,status:'operating'};
test('the genuine Federal Avenue 1 vehicle does not authorize its local freight company',async()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const bus=compiledPhysicalBusAt(1,compilePhysicalBus(world,federalAvenueBus));
 assert.equal(bus.route,routeId);assert.equal(bus.atStop,'总统府站');
 assert.equal(bus.nextStop,'喜乐西站公交站');
 const freight=create(1700000000000).firms[8];
 assert.equal(freight.name,'喜乐城货运站');
 const value=await port({...empty,firms:[freight]})(bus.route);
 assert.deepEqual(value,{routeId,status:'no-authority',mayOperate:false});
});
test('only server catalog exact IDs, and an unavailable read is not represented as no approval',async()=>{
 let calls=0;
 const read=makeBusOperatorCapabilityReader({officialCityBusRoutes:[federalAvenueBus],readVerifiedAuthority:async args=>{
  calls++;assert.deepEqual(args,{routeId,cityId:0});throw Error('unavailable')
 }});
 for(const wrong of ['联邦大道 1 路',routeId.toUpperCase(),routeId+'@150','metro:02'])
  assert.equal((await read(wrong)).status,'unknown-route');
 assert.equal(calls,0);
 assert.equal((await read(routeId)).status,'authority-unavailable');assert.equal(calls,1);
});
test('one effective, unrevoked approved firm is reported, with no fare or payment fields',async()=>{
 const read=port({...empty,grants:[grant],firms:[firm]});
 assert.deepEqual(await read(routeId),{routeId,status:'authorized',mayOperate:true,firmId:grant.firmId,grantId:grant.id});
 for(const [worldNowMs,status] of [[99,'no-authority'],[100,'authorized'],[199,'authorized'],[200,'no-authority']])
  assert.equal((await port({worldNowMs,grants:[grant],firms:[firm]})(routeId)).status,status);
});
test('one-line grants do not leak to another line; revoked, ambiguous and closed fail closed',async()=>{
 for(const [grants,firms,status] of [
   [[{...grant,routeId:'another-line'}],[firm],'no-authority'],
   [[{...grant,revokedMs:150}],[firm],'no-authority'],
   [[grant,{...grant,id:'other-test-only-grant'}],[firm],'ambiguous-authority'],
   [[{...grant,cityId:1}],[firm],'authority-unavailable'],
   [[grant],[{...firm,status:'closed'}],'firm-unavailable'],
   [[grant],[],'firm-unavailable'],
   [[grant],[firm,{...firm,status:'closed'}],'authority-unavailable'],
  ])assert.deepEqual(await port({...empty,grants,firms})(routeId),{routeId,status,mayOperate:false});
});
