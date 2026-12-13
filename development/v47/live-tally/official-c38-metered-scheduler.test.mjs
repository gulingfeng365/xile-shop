import test from 'node:test';
import assert from 'node:assert/strict';
import {newOfficialC38MeteredScheduler} from './official-c38-metered-scheduler.mjs';
import {LIMITS} from '../../v40/budget/ops/quota-reservations.mjs';
const id='c38-ref-qa-meter',now=1798103607942;
const v=x=>Object.fromEntries(Object.keys(LIMITS).map(k=>[k,x]));
function fixture(extra={}){
 const trace=[],clock=()=>now;
 const quota={status:async()=>{trace.push('status');return {freshness:'fresh',projected:v(0),level:'ok',at:now,
 coveredThrough:now,observedAt:now,periodEnd:now+600000};},reserve:async()=>{trace.push('reserve');return {reserved:true};},
 claim:async()=>{trace.push('claim');return {start:true,token:'qa-budget-token'};},
 finish:async(job,token,actual)=>{assert.equal(token,'qa-budget-token');assert.equal(job,'civic2:'+id+':500:0');assert.deepEqual(actual,v(1));trace.push('finish');return {exceeded:[]};},...extra.quota};
 const readNeed=extra.readNeed??(async()=>({status:'ready',verified:true,contestId:id,scope:'official-c38-closed',population:25000001,
 part:500,attempt:0,ceiling:v(10),reserveForOtherWork:v(0)}));
 const runMeteredShard=extra.runMeteredShard??(async x=>{
  trace.push('run');assert.equal(x.expectedRows,1);assert.equal(x.part,500);assert.equal(x.claim,undefined);
  return {verifiedMeter:true,job:x.job,actual:v(1),result:{status:'checkpointed',part:x.part}};
 });
 return {trace,run:newOfficialC38MeteredScheduler({quota,readNow:clock,readNeed,runMeteredShard})};
}
test('500th-index grown cohort shard may run only after atomic signed quota claim',async()=>{
 const f=fixture();assert.deepEqual(await f.run(id),{status:'metered',checkpointed:true});
 assert.deepEqual(f.trace,['status','reserve','claim','run','finish']);
});
test('lost claims never start work; unavailable telemetry never settles a started ticket',async()=>{
 const lost=fixture({quota:{claim:async()=>({start:false})}});
 assert.deepEqual(await lost.run(id),{status:'claim-deferred'});assert.deepEqual(lost.trace,['status','reserve']);
 const unmetered=fixture({runMeteredShard:async()=>({actual:v(1)})});
 assert.deepEqual(await unmetered.run(id),{status:'metering-reconciliation'});
 assert(!unmetered.trace.includes('finish'));
});
test('pending or unverified polls are not scheduled and never access quota',async()=>{
 const f=fixture({readNeed:async()=>({status:'ready',verified:false})});
 assert.deepEqual(await f.run(id),{status:'not-scheduled'});assert.deepEqual(f.trace,[]);
});
