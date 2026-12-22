import test from 'node:test';
import assert from 'node:assert/strict';
import {projectBusDemand} from '../development/society/world63-bus-demand.mjs';
import {sampleNpcStreetMobility as sample} from '../site/city2d-npc-street-mobility.js';
const point={serviceId:'trip',worldMs:5000};
const scope={serviceId:'trip',routeKey:'R',worldEpoch:'W',operatorId:'O',vehicleId:'bus',
 from:'A',to:'B',topologyVersion:'v1',arrivalPhase:20000,decisionWorldMs:5000};
const p={intentKey:'x',actorId:'npc-ride-bus-20000',waitMs:500,expectedFare:1,expectedWaitMs:1000,
 repeatLimit:2,organiseAfterMs:3000,maxFare:2,maxWaitMs:2000,willComplain:true,willOrganise:true};
const other={...p,actorId:'n2',intentKey:'y',maxFare:4};
const snapshot=()=>({
 service:{...scope,status:'operating',openedWorldMs:4500,departWorldMs:7000},
 quote:{...scope,ok:true,state:'quoted',currency:'federal-coins',fareVersion:'v1',approvalId:'approval',
 receivableRef:'operator',amount:1,validFromWorldMs:2000,validUntilWorldMs:7000},
 cohort:{scope:{...scope},asOfWorldMs:4000,cohortVersion:'C',rows:[{...p},{...other}]},
 conditions:{...scope,extraWaitMs:0,missedRuns:0,incidentId:'incident',unresolvedSinceWorldMs:1500,assemblyMinimum:2}
});
const project=s=>projectBusDemand(point,async()=>s);
test('a change filters individual demand and drops repeated observations',async()=>{
 const s=snapshot();s.cohort.rows.push({...p});
 const a=await project(s);assert.equal(a.willing,2);assert.equal(a.complaints.length,0);
 Object.assign(s.quote,{amount:3,fareVersion:'v2',approvalId:'approved-2'});
 const b=await project(s);assert.equal(b.leaving,1);assert.equal(b.willing,1);
 assert.equal(b.complaints.length,2);assert.equal(b.gathering,null);assert.deepEqual(await project(s),b);
 s.cohort.rows[1].maxFare=null;assert.equal((await project(s)).unknown,1);
});
test('missed runs and unresolved delay can cause a gathering only with enough willing people',async()=>{
 const s=snapshot();Object.assign(s.conditions,{extraWaitMs:1501,missedRuns:2});
 const b=await project(s);assert.equal(b.leaving,2);assert.deepEqual(b.gathering.participants,[p.actorId,'n2']);
 s.conditions.unresolvedSinceWorldMs=2001;assert.equal((await project(s)).gathering,null);
 s.conditions.unresolvedSinceWorldMs=0;s.cohort.rows[0].willOrganise=false;
 assert.equal((await project(s)).gathering,null);
 s.cohort.rows[1].willComplain=false;assert.equal((await project(s)).complaints.length,1);
});
test('no quote, wrong world, stale service, conflicting actors, future or unknown snapshot fail closed',async()=>{
 for(const mutate of [s=>s.quote=null,s=>s.quote.worldEpoch='other',s=>s.quote.validUntilWorldMs=5000,
  s=>s.conditions.vehicleId='bad',s=>s.cohort.scope.from='C',s=>s.cohort.asOfWorldMs=5100,
  s=>s.cohort.rows[1].actorId=p.actorId,s=>s.cohort.rows[1].intentKey=p.intentKey,
  s=>s.service.departWorldMs=5000,s=>s.quote.amount=0]){
  const s=snapshot();mutate(s);assert.equal((await project(s)).ok,false);
 }
 assert.equal((await projectBusDemand(point)).ok,false);
});
const bus={route:'R',vehicleId:'bus',arrivalPhase:20000,nextStop:'B',atStop:'A',stopped:true,
 doors:1,footX:0,footY:0,doorX:10,doorY:10};
const frame=(busDemand,legElapsed,more={},start=5000)=>sample({busDemand,busPhase:start+legElapsed,
 buses:[{...bus,legElapsed,...more}]});
test('waiting, boarding, sharing and alighting use the same decision including transfers',async()=>{
 const s=snapshot();s.quote.amount=3;const v=(await project(s)).visual;
 const map=new Map([[v.id,v]]);
 for(const t of [2500,5000,8100]){
  const old=frame(undefined,t),next=frame(map,t);
  assert.equal(old.people.length+old.onboard.length,1);
  assert.equal(next.people.length+next.onboard.length,0);
 }
 const change={route:'R2',atStop:'B',nextStop:'C',arrivalPhase:43000};
 assert.equal(frame(map,500,change,20000).people.length,0);
 assert.equal(frame(map,2500,change,20000).people.length,1);
 assert.equal(frame(map,500,{...change,passengerLayover:{...bus,name:'B',elapsed:500}},20000).people.length,0);
 s.quote.amount=2;map.set(v.id,(await project(s)).visual);
 assert.match(frame(map,2500).people[0].greeting,/贵/);
 assert.equal(frame(map,500,change,20000).people[0].travel,'下车');
});
