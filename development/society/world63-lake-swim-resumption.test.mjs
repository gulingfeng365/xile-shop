import assert from 'node:assert/strict';
import test from 'node:test';
import {isolatedResumingLakeSwimEvidence,isolatedLakeResumptionPolicy} from './world63-lake-swim-resumption.mjs';
import {createWorld63SwimPractice,isolatedSwimPracticePolicy} from './world63-swim-practice.mjs';
import {openWorld63SwimPracticeSqlite} from './world63-swim-practice-sqlite.mjs';

async function qualifiedImage(){
 const ledger=openWorld63SwimPracticeSqlite();
 try{
  const p=createWorld63SwimPractice(isolatedSwimPracticePolicy,'A',ledger);
  for(const action of ['start','right','up','right','right','down','down','right','up'])assert.equal((await p.perform(action)).ok,true);
  assert.equal(p.read().qualification,'trained');return ledger.image();
 }finally{ledger.close()}
}
const image=await qualifiedImage();
const a={uid:'practice-account-A',cid:'practice-CID-A',generation:1},epoch={worldEpoch:'practice-epoch-A',epochWorldMs:1000};
const dormant={mode:'pending-proof',maySettle:false};
const deep={mode:'observed-deep',maySettle:false};

function room(){
 const owner={},env={SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1'};
 let head={...a,...epoch,sessionBinding:'test-session-A',topologyVersion:'test-topology',version:2,processedWorldMs:2500};
 let now={protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:1,motionMs:1000,worldMs:2600};
 let last=null,forwarded=0,mustHold=null;
 const paints=[];
 env.WORLD_CLOCK={fetch:async()=>({ok:true,json:async()=>now})};
 function change(edit){head={...head,...edit}}
 function setClock(edit){now={...now,...edit}}
 function frame(commitId,{kind='linear',from,source='isolated-world63-committed-foot-v1',edit={}}={}){
  const started=from??now.motionMs;
  now={...now,motionMs:now.motionMs+20,worldMs:now.worldMs+30};
  const segment={from:started,to:now.motionMs,start:[20,25],end:kind==='held'?[20,25]:[21,25],motion:kind};
  last={...head,owner,source,committed:true,commitId,frameRevision:now.motionMs,blockerRevision:1,clock:{...now},
   motion:{kind:'continuous-footing',room:'street',from:started,at:now.motionMs,segments:[segment]},...edit};
  return last;
 }
 const producer={async readCommittedFoot(_owner,pin){
  if(mustHold)await mustHold();
  return last?.commitId===pin.commitId?last:null;
 }};
 // Only this test seam supplies a minimal reader. Real 226/6fa geometry and
 // motion separately pass at 9fd1bc7. These tests target the new consumer gate.
 function simplified({producer:p,readLifeHead}){
  return async (owner,id)=>{
   const before=await readLifeHead();
   if(!before)return dormant;
   const exact=await p.readCommittedFoot(owner,{...before,clock:{...now},commitId:id});
   if(!exact)return dormant;
   if(!await readLifeHead())return dormant;
   forwarded++;
   return deep;
  };
 }
 const make=()=>isolatedResumingLakeSwimEvidence({policy:isolatedLakeResumptionPolicy,owner,producer,
  environment:env,readLifeHead:()=>head,readResumeClock:()=>now,committedObserver:simplified,
  ledgerInput:{image},render:r=>paints.push(r)});
 return {env,owner,make,frame,change,setClock,paints,forwarded:()=>forwarded,
  waitWith:cb=>{mustHold=cb}};
}

function silent(s){
 assert.equal(s.mode,'pending-proof');assert.equal(s.qualification,'unknown');
 assert.equal(s.canAsk,false);assert.equal(s.temporarilyDown,false);assert.equal(s.recoveryConfirmed,false);
 assert.equal(s.maySettle,false);assert.equal(s.visible,false);
}

test('cold start and cursor rebind are pending; historical, held and pre-baseline cuts cannot revive old UI', async()=>{
 const w=room(),r=w.make();
 try{
  silent(r.status());
  w.frame('stale-history',{source:'isolated-last-foot-history'});
  silent(await r.observe(w.owner,'stale-history'));
  const armed=await r.armCurrent(w.owner);
  assert.equal(armed.armed,true);silent(armed.view);
  silent(await r.observe(w.owner,'stale-history'));
  w.frame('stationary',{kind:'held'});silent(await r.observe(w.owner,'stationary'));
  w.frame('older-start',{from:1000});silent(await r.observe(w.owner,'older-start'));
  assert.equal(w.forwarded(),0);
  const current=w.frame('new-move');const view=await r.observe(w.owner,current.commitId);
  assert.equal(view.mode,'observed-deep');assert.equal(view.qualification,'trained');
  assert.equal(view.maySettle,false);assert.equal(view.recoveryConfirmed,false);
  w.frame('later-held',{kind:'held'});
  assert.equal((await r.observe(w.owner,'later-held')).qualification,'trained','a live held frame may follow proved movement');
 }finally{r.close()}
});

test('new service and session reopen the proof only after a fresh current action',async()=>{
 const w=room(),first=w.make();
 try{
  assert.equal((await first.armCurrent(w.owner)).armed,true);
  const old=w.frame('before-process-restart');assert.equal((await first.observe(w.owner,old.commitId)).qualification,'trained');
 }finally{first.close()}
 w.change({sessionBinding:'test-session-after-reconnect',version:3});
 const second=w.make();
 try{
  silent(second.status());
  assert.equal((await second.armCurrent(w.owner)).armed,true);
  silent(await second.observe(w.owner,'before-process-restart'));
  w.frame('matching-new-session');assert.equal((await second.observe(w.owner,'matching-new-session')).qualification,'trained');
 }finally{second.close()}
});

test('disconnect drops a late response immediately, and non-owner input cannot clear or revive the real view',async()=>{
 const w=room(),r=w.make();
 try{
  await r.armCurrent(w.owner);w.frame('first-proof');
  assert.equal((await r.observe(w.owner,'first-proof')).qualification,'trained');
  silent(r.invalidate({}));assert.equal(r.status().qualification,'trained');
  let arrived,allow;
  const requested=new Promise(resolve=>{arrived=resolve});
  w.waitWith(()=>{arrived();return new Promise(resolve=>{allow=resolve})});
  w.frame('late-proof');const inFlight=r.observe(w.owner,'late-proof');await requested;
  silent(r.invalidate(w.owner));silent(r.status());allow();
  silent(await inFlight);silent(r.status());
  w.waitWith(null);w.change({sessionBinding:'active-new-session',version:3});
  assert.equal((await r.armCurrent(w.owner)).armed,true);
  w.frame('restored-proof');assert.equal((await r.observe(w.owner,'restored-proof')).qualification,'trained');
 }finally{r.close()}
});

test('other life, session, epoch, or rollback in either game clock cannot reuse an armed cut',async()=>{
 for(const edit of [{uid:'practice-account-B',cid:'practice-CID-B'},{cid:'wrong-CID'},{generation:2},
                    {worldEpoch:'other-epoch'},{sessionBinding:'other-session'},{topologyVersion:'other-topology'}]){
  const w=room(),r=w.make();
  try{await r.armCurrent(w.owner);w.change(edit);w.frame('on-other-head');
   silent(await r.observe(w.owner,'on-other-head'));assert.equal(w.forwarded(),0);
  }finally{r.close()}
 }
 for(const edit of [{worldMs:2520},{motionMs:960},{revision:2},{rate:50}]){
  const w=room(),r=w.make();
  try{await r.armCurrent(w.owner);w.setClock(edit);w.frame('clock-is-not-continuous');
   silent(await r.observe(w.owner,'clock-is-not-continuous'));assert.equal(w.forwarded(),0);
  }finally{r.close()}
 }
});

test('a fresh genuine action in the next generation cannot inherit the existing qualification',async()=>{
 const w=room();w.change({generation:2,sessionBinding:'test-session-next-life'});const r=w.make();
 try{
  assert.equal((await r.armCurrent(w.owner)).armed,true);
  w.frame('confirmed-other-life');
  const result=await r.observe(w.owner,'confirmed-other-life');
  assert.equal(result.mode,'observed-deep');assert.equal(result.qualification,'unknown');
  assert.equal(result.maySettle,false);
 }finally{r.close()}
});

test('after a missing current cut, an exact repeat of the old moving frame cannot restore the view',async()=>{
 const w=room(),r=w.make();
 try{
  assert.equal((await r.armCurrent(w.owner)).armed,true);
  w.frame('last-confirmed');assert.equal((await r.observe(w.owner,'last-confirmed')).qualification,'trained');
  silent(await r.observe(w.owner,'missing-current-cut'));
  silent(await r.observe(w.owner,'last-confirmed'));
  w.frame('held-after-gap',{kind:'held'});silent(await r.observe(w.owner,'held-after-gap'));
  w.frame('new-move-after-gap');
  assert.equal((await r.observe(w.owner,'new-move-after-gap')).qualification,'trained');
 }finally{r.close()}
});
