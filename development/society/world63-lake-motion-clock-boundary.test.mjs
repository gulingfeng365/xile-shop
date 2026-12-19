import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Read actual 4f39 backup source functions; no account, database, world-clock network or renderer used.
const get=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const sources={clock:get('./worker.mjs'),authority:get('./authority-read.mjs'),
 scope:get('./world63-scene-authority.mjs'),consumer:get('./world63-session-lake-candidate.mjs')};
export async function verifyLakeMotionClock(sources,assert){
 const strip=s=>s.replace(/^import[^\n]*\n/gm,'').replace(/^export /gm,'');
 const start=sources.clock.indexOf('export async function readClock(env)'),end=sources.clock.indexOf('export async function sample(env)',start);
 assert.ok(start>=0&&end>start);
 const readClock=new Function('Request','readWorldCalendar',strip(sources.clock.slice(start,end))+'\nreturn readClock')(
  class FixtureClockRequest {},()=>null);
 const {readAuthority,checkAuthority}=new Function('readClock',strip(sources.authority)+'\nreturn {readAuthority,checkAuthority}')(readClock);
 const readWorld63SceneAuthority=new Function('authorizeWorld63','readAuthority','checkAuthority','readState','readWorld63Epoch','validWorld63',
  strip(sources.scope)+'\nreturn readWorld63SceneAuthority')(
  (_req,env)=>env.identity,readAuthority,checkAuthority,db=>db.fixture.head,db=>db.fixture.epoch,()=>true);
 const stage=new Function('readWorld63SceneAuthority','readState','stageWorld63LakeExposure','world63LifePolicy',
  strip(sources.consumer)+'\nreturn stageWorld63SessionLakeExposure')(
  readWorld63SceneAuthority,db=>db.fixture.head,async (_snapshot,input,authority)=>{
   // Probe only the handoff to the old reducer. Sol's geometry/state machine is not repeated.
   const keys=Object.keys(input.clock).sort();
   await authority.lookup({worldVersion:4,clockRevision:input.clock.revision,exposureId:'isolated-motion:case'});
   return {applied:false,reason:'handoff-audit',keys};
  },Object.freeze({mode:'fixture-only'}));
 function fixture(clock,processed=2600){
  const calls={clock:0,sql:0,external:0,lookup:0},seen=[];
  const row={uid:'fixture:ordinary',deposit:null,frozen:null,version:4,processed_ms:processed,law_revision:0};
  const env={identity:row.uid,WORLD_CLOCK:{fetch:async()=>{calls.clock++;return {ok:true,json:async()=>clock}}},
   XILE_DB:{fixture:{head:{state:{now:processed,people:{[row.uid]:{cid:'fixture:role',generation:3}}},version:4},
    epoch:{request_id:'fixture:init',world_ms:1000}},
    prepare(query){calls.sql++;assert.match(query,/^SELECT/);return {bind:uid=>({first:async()=>{assert.equal(uid,row.uid);return row}})}}}};
  const provider={officialWorld:{},lookup:async ref=>{calls.lookup++;seen.push(ref);return null}};
  return {run:()=>stage({},env,'isolated-motion:case',provider),env,calls,seen};
 }
 const input={protocol:'world63-dual-phase-v1',worldMs:2600,motionMs:1610,paused:false,revision:6,rate:1.5};
 // Formal dual-clock v1 packet at supported alternate speed cannot reach the 4f39 motion source.
 const slow=fixture(input);
 assert.deepEqual(await slow.run(),{applied:false,reason:'clock-unavailable'});
 assert.deepEqual(slow.calls,{clock:1,sql:0,external:0,lookup:0});
 // Accepted 50x does not preserve the wire's motion phase or protocol in either old service.
 const dualFast=fixture({...input,rate:50});
 assert.deepEqual(await readClock(dualFast.env),{worldMs:2600,paused:false,rate:50,revision:6});
 const result=await dualFast.run();
 assert.deepEqual(result.keys,['paused','rate','revision','worldMs']);
 assert.deepEqual(dualFast.seen,[{worldVersion:4,clockRevision:6,exposureId:'isolated-motion:case',actor:'fixture:ordinary',epochId:'fixture:init',epochAt:1000}]);
 assert.equal(dualFast.calls.lookup,1);
 // Keep DB processed time distinct. A newer world sample is not a usable motion anchor.
 const drift=fixture({...input,rate:50},2599);
 assert.deepEqual(await drift.run(),{applied:false,reason:'world-head-unsynced'});
 assert.equal(drift.calls.lookup,0);
}

await verifyLakeMotionClock(sources,assert);
console.log('3 read-only cross-service clock edge traces');
