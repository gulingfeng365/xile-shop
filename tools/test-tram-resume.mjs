// Isolated passenger clock. No online read, storage write, or clock mutation.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {setImmediate as settle} from 'node:timers/promises';
import {busSeatScope,confirmedBusResumePhase} from '../site/city2d-bus-continuation.js';

const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=src.indexOf('function passengerClock(');
assert.ok(start>0);
const source=src.slice(start,src.indexOf('\n}',start)+2);
const scope='b'.repeat(64);
function fixture(){
 const state={now:0,phase:7200,scope,reads:0,rejected:false,paused:false};
 const now=()=>state.now;
 const page={busSeatScope,confirmedBusResumePhase,world63OwnerPlay:true,travelEpoch:0,
  document:{hidden:false},tell(){},Date:{now},performance:{now},
  society:{
   visualReturnScope:()=>state.scope,sessionRejected:()=>state.rejected,
   trafficTime:()=>state.phase,roadClockPaused:()=>state.paused,
   async refreshResidents(){
    state.reads++;
    if(state.offline)throw Error('offline');
    return {visualReturnScope:state.scope,me:{},paused:state.paused,
     trafficClock:{paused:state.paused,protocol:'world63-dual-phase-v1',revision:1,
      worldMs:500000+state.now,rate:state.paused?0:1.5,motionMs:state.phase}}
   }
  }};
 runInNewContext(source,page);
 const clock=page.passengerClock();
 return {state,page,tick:()=>clock(state.phase)};
}

test('hidden time needs a matching clock read before transit can resume',async()=>{
 const {page,state,tick}=fixture();
 assert.equal(tick(),7200);
 page.document.hidden=true;
 state.now+=15000;state.phase+=15000;
 assert.equal(tick(),null);
 assert.equal(state.reads,0);
 page.document.hidden=false;
 page.travelEpoch++;
 assert.equal(tick(),null);assert.equal(tick(),null);
 assert.equal(state.reads,1);
 await settle();
 assert.equal(tick(),22200);
});

test('an interrupted or paused read cannot complete a trip, recovery can retry',async()=>{
 const {page,state,tick}=fixture();
 page.travelEpoch++;
 state.offline=true;
 assert.equal(tick(),null);
 await settle();
 state.offline=false;state.paused=true;state.now=2000;
 assert.equal(tick(),null);
 await settle();
 state.paused=false;state.now=4000;state.phase=9200;
 assert.equal(tick(),null);
 await settle();
 assert.equal(tick(),9200);
 assert.equal(state.reads,3);
});

test('a future clock, account change or rejected session cannot grant arrival',async()=>{
 for(const change of [{phase:50000},{scope:'d'.repeat(64)},{rejected:true}]){
  const {state,tick}=fixture();
  Object.assign(state,change);
  assert.equal(tick(),null);
  await settle();
  assert.equal(tick(),null);
 }
});

test('a response after another suspension is stale',async()=>{
 const {page,state,tick}=fixture();
 page.travelEpoch++;
 assert.equal(tick(),null);
 page.travelEpoch++;
 await settle();
 assert.equal(tick(),null);
 assert.equal(state.reads,1);
 state.now=1200;state.phase=8400;
 assert.equal(tick(),null);
 await settle();
 assert.equal(tick(),8400);
});
