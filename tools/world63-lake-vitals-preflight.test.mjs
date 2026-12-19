import assert from 'node:assert/strict';
import test from 'node:test';
import {createIsolatedLakeVitalsPreflight} from '../development/society/world63-lake-vitals-preflight.mjs';

// Explicit isolated fixture: original committed-foot adapter with pinned
// identity/phase checks. Probe footing here is not a production scene witness
// or the physical geometry test already covered by the source adapter.
const clock={protocol:'world63-dual-phase-v1',paused:false,rate:1.5,worldMs:2620,motionMs:1120,revision:4};
const role={uid:'fixture-user',cid:'fixture-current-life',sessionBinding:'fixture-session',generation:2,
 worldEpoch:'fixture-init',epochWorldMs:1000,topologyVersion:'fixture-topology',version:5,processedWorldMs:2500};
const commit='fixture-water-frame-01';
function sample({afterHead,afterClock,framePatch,region='deep',completeDeep=true,enabled=true}={}){
 const owner=Object.freeze({}),seen={clock:0,foot:0,detector:0};
 const testArea={at(){return {contained:true}}};
 const check=createIsolatedLakeVitalsPreflight({
  owner,
  env:{SOCIETY:enabled?'sandbox':'production',WORLD63_DUAL_PHASE:'isolated-v1',
   WORLD_CLOCK:{fetch:async()=>({ok:true,json:()=>{
    seen.clock++;return seen.clock%2===0?{...clock,...afterClock}:clock;
   }})}},
  officialWorld:testArea,
  readLifeHead:async()=>seen.clock%2===0?{...role,...afterHead}:role,
  readCommittedFoot:async pin=>{
   seen.foot++;
   if(pin.commitId!==commit)return null;
   return {...pin,owner,committed:true,source:'isolated-world63-committed-foot-v1',blockerRevision:3,frameRevision:8,
    motion:{kind:'continuous-foot-immersion',room:'street',from:1100,at:1120,segments:[
     {from:1100,to:1120,start:[12,12],end:[12,12],motion:'held'}]},...framePatch};
  },
  detectFooting:(area,witness)=>{
   seen.detector++;assert.equal(area,testArea);assert.equal(witness.at,1120);
   return {region,completeDeep};
  }
 });
 return {owner,seen,run:(request=commit,caller=owner)=>check(caller,request)};
}

test('complete deep preview may repeat by one opaque source ID, but never creates a readable settlement nonce',async()=>{
 const a=sample();
 const onlyPreview={admitted:false,reason:'observation-only-no-effect-receipt'};
 assert.deepEqual(await a.run(),onlyPreview);
 assert.deepEqual(await a.run(),onlyPreview);
 assert.deepEqual(a.seen,{clock:4,foot:2,detector:2});
 const alias=await a.run('fixture-water-alias-01');
 assert.deepEqual(alias,{admitted:false,reason:'no-current-water-observation'});
});
test('false scope/continuity, stale phase or role, shallow, caller-supplied qualification and production are refused',async()=>{
 for(const s of [
   {afterHead:{generation:3}},{afterHead:{sessionBinding:'fixture-old-session'}},
   {afterHead:{version:6}},{afterClock:{revision:5}},
   {framePatch:{committed:false}},{framePatch:{motion:{from:1100,at:1120,segments:[]}}},
   {region:'deep',completeDeep:false},{region:'shore',completeDeep:false},{enabled:false}
 ]){
  assert.deepEqual(await sample(s).run(),{admitted:false,reason:'no-current-water-observation'});
 }
 const checked=sample();
 assert.deepEqual(await checked.run({commitId:commit,swimTrained:true,sourceNonce:'forged-nonce'}),
  {admitted:false,reason:'invalid-water-preflight-request'});
 assert.deepEqual(await checked.run(commit,{}),{admitted:false,reason:'invalid-water-preflight-request'});
 assert.deepEqual(checked.seen,{clock:0,foot:0,detector:0});
});
