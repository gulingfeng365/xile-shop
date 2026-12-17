import {test} from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {expand} from '../../site/city2d-roam.js';
import {compilePhysicalBus,compiledPhysicalBusAt} from '../../site/city2d-physical-bus.js';
import {federalAvenueBus as spec} from '../../site/city2d-federal-bus.js';
import {federalServiceAt,verifyFederalPlatformService} from './world63-federal-service-table.mjs';
assert.equal(process.env.CITY_NATIONAL,'1');
const map=region(simulate(0));map.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(map,0,()=>{});
const route=compilePhysicalBus(map,spec),v='verified-geometry-r1';
const ms=(c,i)=>Math.ceil((c*route.cycleMs+(i?9000+route.legs[0].travel:0))*50);
const actor=(time)=>({uid:'fixture-owner',generation:1,worldEpoch:'fixture-epoch',restricted:false,clock:{worldMs:time,paused:false,rate:50}});
test('both actual exits match unchanged map schedule and absolute 50× boundaries after long elapsed time',()=>{
 for(const c of [0,1,205633,204112304])for(const i of [0,1]){
  const o=ms(c,i),s=federalServiceAt(route,o,v),b=compiledPhysicalBusAt(o/50,route);
  assert.equal(s.cycle,b.cycle);assert.deepEqual([s.from,s.to],[b.atStop,b.nextStop]);
  assert.deepEqual(s.door,{x:b.doorX,y:b.doorY});assert.equal(s.doors,true);
  assert.equal(s.openedWorldMs,o);
  assert.equal(federalServiceAt(route,s.departWorldMs-1,v).serviceId,s.serviceId);
  assert.equal(federalServiceAt(route,s.departWorldMs-1,v).doors,true);
  assert.equal(federalServiceAt(route,s.departWorldMs,v).doors,false);
  assert.equal(federalServiceAt(route,s.arrivalWorldMs-1,v).serviceId,s.serviceId);
  assert.equal(federalServiceAt(route,s.arrivalWorldMs,v).from,s.to);
  assert.equal(federalServiceAt(route,s.arrivalWorldMs,v).doors,true);
  assert.equal(federalServiceAt(route,o+100,v).serviceId,s.serviceId);
 }
});
test('deny unless a fresh server motion receipt matches identity, direction and actual open service',async()=>{
 const at=ms(9,1)+1000,a=actor(at),s=federalServiceAt(route,at,v);
 const proof={...a,receiptId:'opaque-test-receipt',kind:'authoritative-platform-contact',topologyVersion:v,
  serviceId:s.serviceId,vehicleId:s.vehicleId,stop:s.from,worldMs:at-500,expiresWorldMs:at+5000};
 const verify=(p,a0=a)=>verifyFederalPlatformService(a0,proof.receiptId,{route,topologyVersion:v,readPlatformReceipt:async()=>p});
 assert.deepEqual(await verify(proof),{ok:true,service:s});
 assert.equal((await verifyFederalPlatformService(a,proof.receiptId,{route,topologyVersion:v})).ok,false);
 for(const [k,value] of [['kind','visual-presence'],['uid','other'],['worldEpoch','old'],['generation',2],
  ['topologyVersion','old'],['expiresWorldMs',at-1],['worldMs',at+1],['stop',s.to],['vehicleId','wrong'],
  ['serviceId','replay'],['receiptId','other']])assert.equal((await verify({...proof,[k]:value})).ok,false,k);
 assert.equal((await verify(proof,{...a,clock:{...a.clock,paused:true,rate:0}})).ok,false);
 assert.equal((await verify(proof,{...a,clock:{...a.clock,rate:1}})).ok,false);
 assert.equal((await verify(proof,{...a,clock:{...a.clock,rate:undefined}})).ok,false);
 assert.equal((await verify({...proof,expiresWorldMs:s.departWorldMs+1},actor(s.departWorldMs))).ok,false);
});
