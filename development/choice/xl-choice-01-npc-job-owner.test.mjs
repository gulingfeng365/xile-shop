import test from 'node:test';import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {fixture} from './xl-choice-01-original-job-fixture.mjs';
import {reviewOriginalNpcJobEvents,npcOriginalJobReadAuthority as A} from './xl-choice-01-npc-job-owner.mjs';
const {round}=Math;
const direct=(f,{weights={wage:100},revision=100,processedRevision=0,cooldown=0,calendarLabel='1999-01-01'}={})=>{
 const q=f.rows[0].q;
 const event=n=>({eventId:'owner-event-'+n,actorKey:q.cid,domain:'jobs',trigger:'unemployed',epochId:q.epochId,worldVersion:q.worldVersion,worldMs:q.worldMs,revision:n,calendarLabel});
 let checkpoint={...event(revision),committed:true,q:{...q,calendarLabel},ownerReceipt:'fixture-existing-applicant-event',processedRevision,cooldownUntilWorldMs:cooldown,memberRevision:2,memberEventRequestId:'fixture-original-pop-event-'+q.ordinal,candidateScopeVersion:'fixture-original-scope',regionId:f.scope.regionId,preferences:weights};
 let candidateComplete=true,active=true,ownerReads=0,applicantReads=0,candidateReads=0,sqlReads=0;
 const db={prepare(sql){assert.match(sql,/^\s*(SELECT|WITH|PRAGMA)/i);sqlReads++;return f.db.prepare(sql)}};
 const deps={db,readOwnedEvent:async e=>{ownerReads++;return e.eventId===checkpoint.eventId?checkpoint:null},
  readApplicantState:async current=>{applicantReads++;return {...current,source:'formal-npc-applicant-state-owner',receiptId:'existing-applicant-state-'+q.cid,committed:true,age:25,active:true,currentOccupation:null,available:true,seekingEmployment:active,minimumPay:12,preferredSectors:[7,6,8]}},
  readCandidateScope:async p=>{candidateReads++;return {authorized:true,complete:candidateComplete,q:p.q,ownerReceipt:p.ownerReceipt,applicantReceipt:p.applicantReceipt,regionId:p.regionId,version:'fixture-original-scope',candidates:f.rows.map(r=>({q:r.q,proofReferences:r.refs,expiresAt:q.worldMs+30000}))}},
  proofReaders:f.readers};
 return {event,deps,checkpoint:patch=>{checkpoint={...checkpoint,...patch}},partial:()=>candidateComplete=false,inactive:()=>active=false,counts:()=>({ownerReads,applicantReads,candidateReads,sqlReads})};
};
test('existing original POP member and posted jobs: two isolated distinct original role preferences, no applications/employment/pay',async t=>{
 const durations=[1800000,2700000,3600000],f=await fixture(t,{jobDurations:durations,npcEvent:true}),g=await fixture(t,{alternateMember:true,jobDurations:durations,npcEvent:true});
 const a=direct(f,{revision:2,weights:{wage:100}}),b=direct(g,{revision:2,weights:{workMs:100}});
 assert.notEqual(a.event(2).actorKey,b.event(2).actorKey);
 const read=async x=>reviewOriginalNpcJobEvents([x.event(2)],x.deps,A);
 const x=await read(a),y=await read(b);assert.equal(x.outcomes[0].status,'proposal-only');assert.equal(y.outcomes[0].status,'proposal-only');assert.notEqual(x.outcomes[0].optionId,y.outcomes[0].optionId);
 // Original job ids derive exact original firm/role/post, not role model label.
 await f.c.search();await g.c.search();
 assert.equal(x.outcomes[0].optionId,f.c.getState().result.options.find(o=>o.metrics.wage===16).id);
 assert.equal(y.outcomes[0].optionId,g.c.getState().result.options.find(o=>o.metrics.workMs===1740000).id);
 assert(x.notEventAcknowledgement&&y.notEventAcknowledgement);assert.equal(x.writes+y.writes,0);
 for(const z of [f,g]){assert.equal(z.receipts().length,0);assert.deepEqual(z.cash(),[100,100,100]);assert.equal(await z.currentOccupation(),null)}
});
test('100 and 1000 existing event records coalesce before indexed original POP/offer reads; owner replay/cooldown/no current need do not search',async t=>{
 const f=await fixture(t,{npcEvent:true}),checks=[];
 for(const n of [100,1000]){
  const a=direct(f,{revision:n}),events=Array.from({length:n},(_,i)=>a.event(i+1));
  const start=performance.now(),result=await reviewOriginalNpcJobEvents(events,a.deps,A),elapsed=performance.now()-start;
  assert(result.ok);assert.equal(result.coalescedActorDomainCount,1);assert.equal(result.supersededOrDuplicateCount,n-1);assert.equal(result.outcomes[0].status,'proposal-only');
  const counts=a.counts();assert.equal(counts.ownerReads,2);assert.equal(counts.applicantReads,2);assert.equal(counts.candidateReads,1);
  assert(counts.sqlReads>0&&counts.sqlReads<150);
  checks.push({syntheticOwnerEvents:n,actualReadActorCount:1,elapsedMs:round(elapsed*100)/100,...counts});
  a.checkpoint({processedRevision:n,calendarLabel:'2009-01-01',q:{...f.rows[0].q,calendarLabel:'2009-01-01'}});
  const replay=await reviewOriginalNpcJobEvents(events.map(e=>({...e,calendarLabel:'1999-02-01'})),a.deps,A);assert.equal(replay.outcomes[0].status,'already-processed-by-owner');assert.equal(a.counts().candidateReads,1);
  a.checkpoint({processedRevision:0,cooldownUntilWorldMs:f.scope.worldMs+1});
  assert.equal((await reviewOriginalNpcJobEvents(events,a.deps,A)).outcomes[0].status,'cooldown-active');assert.equal(a.counts().candidateReads,1);
  a.checkpoint({cooldownUntilWorldMs:0});a.inactive();assert.equal((await reviewOriginalNpcJobEvents(events,a.deps,A)).outcomes[0].status,'no-verified-active-need');assert.equal(a.counts().candidateReads,1);
 }
 assert.equal(f.receipts().length,0);assert.deepEqual(f.cash(),[100,100,100]);assert.equal(await f.currentOccupation(),null);
 console.log(JSON.stringify({isolatedOriginalSqliteFixture:true,actualProductionActors:0,actualWrites:0,checks}));
});
test('incomplete current source / wrong member revision / unknown original proof are not promoted to an available proposal',async t=>{
 const f=await fixture(t,{npcEvent:true}),a=direct(f,{revision:2});a.partial();assert.equal((await reviewOriginalNpcJobEvents([a.event(2)],a.deps,A)).outcomes[0].status,'incomplete-bounded-candidate-scope');
 const b=direct(f,{revision:2});b.checkpoint({memberRevision:3});assert.equal((await reviewOriginalNpcJobEvents([b.event(2)],b.deps,A)).outcomes[0].status,'unverified-owner-state');assert.equal(b.counts().candidateReads,0);
 const c=direct(f,{revision:2});f.changeProof('budget-8',{wageQuote:8});assert.equal((await reviewOriginalNpcJobEvents([c.event(2)],c.deps,A)).outcomes[0].status,'incomplete-bounded-candidate-scope');const missing=direct(f,{revision:2});missing.checkpoint({memberEventRequestId:'unrelated-existing-receipt'});assert.equal((await reviewOriginalNpcJobEvents([missing.event(2)],missing.deps,A)).outcomes[0].status,'unverified-owner-state');
 const stale=direct(f,{revision:2});stale.checkpoint({candidateScopeVersion:'stale-owner-version'});assert.equal((await reviewOriginalNpcJobEvents([stale.event(2)],stale.deps,A)).outcomes[0].status,'incomplete-bounded-candidate-scope');
 assert.equal(f.receipts().length,0);
});

test('100/1000 separate replayed original-owner batches: committed checkpoint blocks search; one bounded current role, zero writes',async t=>{
 const f=await fixture(t,{npcEvent:true}),samples=[];
 const changes=()=>f.raw.prepare('SELECT total_changes() n').get().n,before=changes();
 for(const n of [100,1000]){
  const a=direct(f,{revision:2,processedRevision:2}),times=[];
  for(let i=0;i<n;i++){
   const start=performance.now(),r=await reviewOriginalNpcJobEvents([{...a.event(2),calendarLabel:i%2?'1999-02-01':'2009-02-01'}],a.deps,A);
   times.push(performance.now()-start);assert.equal(r.outcomes[0].status,'already-processed-by-owner');
  }
  times.sort((a,b)=>a-b);const counts=a.counts();
  assert.equal(counts.ownerReads,n);assert.equal(counts.applicantReads,n);assert.equal(counts.candidateReads,0);
  samples.push({isolatedReplayBatches:n,distinctActualFixtureRole:1,sqlReads:counts.sqlReads,ownerReads:counts.ownerReads,candidateReads:0,p50Ms:round(times[Math.floor((n-1)*.5)]*1000)/1000,p95Ms:round(times[Math.floor((n-1)*.95)]*1000)/1000});
 }
 assert.equal(changes(),before);assert.equal(f.receipts().length,0);
 console.log(JSON.stringify({isolatedOriginalReplayBatchSamples:samples,actualWrites:0,production:false}));
});
