import test from 'node:test';import assert from 'node:assert/strict';import {performance} from 'node:perf_hooks';
import {fixture} from './xl-choice-01-original-job-fixture.mjs';
import {transportFixture,h} from './xl-choice-01-npc-transport-fixture.mjs';
import {reviewOriginalNpcTransportEvents,npcOriginalTransportReadAuthority as A} from './xl-choice-01-npc-transport-owner.mjs';
import {metre} from '../../site/city2d-grid.js';
import {args,targets} from './xl-choice-01-npc-transport-synthetic-fixture.mjs';
test('same original motion read + exact graph: static-only and mixed current unknown are review only, complete synthetic current proposal without travel',async t=>{
 const f=await fixture(t,{npcEvent:true}),a=transportFixture(f,args),changes=()=>f.raw.prepare('SELECT total_changes() n').get().n,before=changes();
 const run=()=>reviewOriginalNpcTransportEvents([a.event(2)],a.deps,A);
 let r=await run();assert.equal(r.outcomes[0].status,'incomplete-bounded-candidate-scope');assert.deepEqual(r.outcomes[0].sourceReview.map(o=>o.staticRouteMetres),[2,4]);assert(r.outcomes[0].sourceReview.every(o=>o.status==='static-only'&&o.estimatedDurationMs===null&&!o.authorizesDeparture));
 a.activateDynamic([targets[0].id]);r=await run();assert.equal(r.outcomes[0].status,'incomplete-bounded-candidate-scope');assert.deepEqual(r.outcomes[0].sourceReview.map(o=>o.status),['current-verified','static-only']);
 a.activateDynamic(targets.map(x=>x.id));r=await run();assert.equal(r.outcomes[0].status,'proposal-only');assert.equal(r.outcomes[0].optionId,targets[0].id);assert(r.outcomes[0].sourceReview.every(o=>o.formalArrival===false&&!o.authorizesPayment));assert.equal(changes(),before);assert.equal(f.receipts().length,0);
 const g=await fixture(t,{npcEvent:true,alternateMember:true}),b=transportFixture(g,{...args,preferences:{durationMs:100}});b.activateDynamic(targets.map(x=>x.id));
 const duration=await reviewOriginalNpcTransportEvents([b.event(2)],b.deps,A);assert.equal(duration.outcomes[0].status,'proposal-only');assert.equal(duration.outcomes[0].optionId,targets[1].id);assert.equal(g.receipts().length,0);
});
test('stale original motion receipt, wrong original topology, vehicle, or unauthorized target cannot substitute role',async t=>{
 for(const mutate of [a=>a.staleMotion(),a=>a.corruptReceipt(),a=>a.stalePins(),a=>a.disableFooting(),a=>{a.candidates[0].originId='other-original-home'}]){
  const f=await fixture(t,{npcEvent:true}),a=transportFixture(f,args);a.activateDynamic(targets.map(x=>x.id));mutate(a);const r=await reviewOriginalNpcTransportEvents([a.event(2)],a.deps,A);assert.notEqual(r.outcomes[0].status,'proposal-only');
  assert(!(r.outcomes[0].sourceReview??[]).some(o=>o.currentWalkingMetres!==null));assert.equal(f.receipts().length,0);
 }
});
test('synthetic current graph, same original role 100/1000 event burst plus repeat batches; no movement/fee',async t=>{
 const samples=[],replays=[];
 for(const n of [100,1000]){
  const f=await fixture(t,{npcEvent:true}),a=transportFixture(f,{...args,revision:n});a.activateDynamic(targets.map(t=>t.id));
  const before=f.raw.prepare('SELECT total_changes() n').get().n,events=Array.from({length:n},(_,i)=>a.event(i+1)),start=performance.now();
  const r=await reviewOriginalNpcTransportEvents(events,a.deps,A);assert.equal(r.outcomes[0].status,'proposal-only');assert.equal(r.supersededOrDuplicateCount,n-1);const counts=a.counts();
  assert.equal(counts.ownerReads,2);assert.equal(counts.needReads,2);assert.equal(counts.candidateReads,2);assert.equal(counts.motionReads,6);assert.equal(counts.footingReads,4);assert.equal(counts.dynamicReads,2);assert.equal(counts.sqlReads,18);
  samples.push({events:n,elapsedMs:performance.now()-start,...counts});
  a.checkpoint({processedRevision:n});const times=[];
  for(let i=0;i<n;i++){const ts=performance.now(),rr=await reviewOriginalNpcTransportEvents([{...a.event(n),displayCalendar:i%2?'1999-02-01':'2009-02-01'}],a.deps,A);times.push(performance.now()-ts);assert.equal(rr.outcomes[0].status,'already-processed-by-owner')}
  times.sort((a,b)=>a-b);assert.equal(a.counts().candidateReads,2);assert.equal(a.counts().motionReads,6);assert.equal(a.counts().sqlReads,18+3*n);replays.push({batches:n,additionalSqlReads:3*n,additionalCandidateReads:0,additionalMotionReads:0,p50:times[Math.floor((n-1)*.5)],p95:times[Math.floor((n-1)*.95)]});
  a.checkpoint({processedRevision:0,cooldownUntilWorldMs:f.scope.worldMs+1});assert.equal((await reviewOriginalNpcTransportEvents([a.event(n)],a.deps,A)).outcomes[0].status,'cooldown-active');a.checkpoint({cooldownUntilWorldMs:0});a.inactive();assert.equal((await reviewOriginalNpcTransportEvents([a.event(n)],a.deps,A)).outcomes[0].status,'no-verified-active-need');assert.equal(a.counts().motionReads,6);
  assert.equal(f.raw.prepare('SELECT total_changes() n').get().n,before);assert.equal(f.receipts().length,0);
 }
 console.log(JSON.stringify({isolatedSyntheticGraphSamples:samples,replayBatches:replays,actualWrites:0}));
});
