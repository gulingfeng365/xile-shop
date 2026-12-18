import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {expand} from '../../site/city2d-roam.js';
import {compilePhysicalBus} from '../../site/city2d-physical-bus.js';
import {federalAvenueBus as line} from '../../site/city2d-federal-bus.js';
import {federalServiceAt} from './world63-federal-service-table.mjs';
import {compareFederalFareEligibility} from './world63-federal-fare-eligibility.mjs';
assert.equal(process.env.CITY_NATIONAL,'1');
const map=region(simulate(0));map.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(map,0,()=>{});
const route=compilePhysicalBus(map,line);
const sample=(n,direction=0)=>{
 const worldMs=Math.ceil((n*route.cycleMs+(direction?9000+route.legs[0].travel:0))*50)+100;
 const service=federalServiceAt(route,worldMs,'audited-map-fixture');
 assert.ok(service?.doors);
 return {worldMs,serviceId:service.serviceId,service}
};
const a=sample(9),b=sample(10),reverse=sample(10,1);
const worldEpoch='synthetic-epoch',operatorId='synthetic-operator',currency='federal-coins',receivableRef='synthetic-payee';
const row=(service,version,amount)=>({state:'approved',fareVersion:version,approvalId:'review-'+version,amount,currency,receivableRef,
 worldEpoch,operatorId,routeKey:service.routeKey,validFromWorldMs:service.openedWorldMs,validUntilWorldMs:service.departWorldMs});
const baseRows=[{intentKey:'r1',maxFare:15},{intentKey:'r2',maxFare:7},{intentKey:'r3',maxFare:2},
 {intentKey:'r4',maxFare:null},{intentKey:'r2',maxFare:7}];
function readers(high=true){
 return {
  readOperatingService:async(id)=>{const q=[a,b,reverse].find(x=>x.serviceId===id);return q&&{...q.service,status:'operating',worldEpoch,operatorId}},
  readApprovedFares:async()=>[row(a.service,'synthetic-v1',high?5:11),row(b.service,'synthetic-v2',high?11:5),row(reverse.service,'synthetic-v3',11)],
  readOfficialReceivable:async()=>({state:'active',kind:'operator-receivable',operatorId,worldEpoch,currency,ref:receivableRef}),
  readFareIntentCohort:async scope=>({kind:'verified-fixed-fare-intent-cohort',cohortVersion:'synthetic-cap-snapshot',
   asOfWorldMs:a.worldMs-1,scope,rows:baseRows})
 }
}
test('same real direction and later operating service support a bounded synthetic comparison, not forecast or profit',async()=>{
 const scope={before:a,after:b},r=await compareFederalFareEligibility(scope,readers());
 assert.deepEqual(r,{ok:true,state:'fixed-cohort-fare-eligibility',cohortVersion:'synthetic-cap-snapshot',cohortSize:4,unknown:1,
  before:{version:'synthetic-v1',eligibleRange:[2,3]},after:{version:'synthetic-v2',eligibleRange:[1,2]},changeRange:[-2,-1]});
 const cheaper=await compareFederalFareEligibility(scope,readers(false));
 assert.deepEqual(cheaper.changeRange,[1,2]);
 assert.ok(!('revenue' in r)&&!('profit' in r)&&!('protests' in r)&&!('intentKeys' in r));
});
test('the actual public timetable is not evidence of an approved fare or bus consumer intents',async()=>{
 const scope={before:a,after:b};let called=false;
 const ask=async()=>{called=true;throw new Error('must not read cohort without current approved rates')};
 const adapters={...readers(),readOperatingService:async id=>[a,b].find(s=>s.serviceId===id)?.service,readFareIntentCohort:ask};
 assert.equal((await compareFederalFareEligibility(scope,adapters)).code,'approved-fares-unavailable');
 assert.equal((await compareFederalFareEligibility(scope)).code,'authority-unavailable');
 assert.equal((await compareFederalFareEligibility(scope,{...readers(),readFareIntentCohort:ask,readApprovedFares:async()=>[]})).code,'approved-fares-unavailable');
 assert.equal(called,false);
 assert.equal((await compareFederalFareEligibility({before:a,after:reverse},readers())).code,'services-not-comparable');
});
test('unbound, hindsight, conflicting duplicate or entirely unknown intent caps fail closed',async()=>{
 const scope={before:a,after:b},good=readers(),check=patch=>compareFederalFareEligibility(scope,{...good,
  readFareIntentCohort:async scope0=>({...await good.readFareIntentCohort(scope0),...patch})});
 assert.equal((await check({scope:{}})).code,'intent-cohort-unavailable');
 assert.equal((await check({asOfWorldMs:b.worldMs})).code,'intent-cohort-unavailable');
 assert.equal((await check({rows:[...baseRows,{intentKey:'r2',maxFare:18}]})).code,'intent-cohort-conflict');
 assert.equal((await check({rows:[{intentKey:'unknown',maxFare:null}]})).code,'intent-caps-unavailable');
});
