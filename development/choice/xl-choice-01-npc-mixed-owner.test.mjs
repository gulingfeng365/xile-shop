import test from 'node:test';import assert from 'node:assert/strict';import {performance} from 'node:perf_hooks';
import {reviewMixedNpcChoiceBurst,npcMixedOwnerReadAuthority as A} from './xl-choice-01-npc-mixed-owner.mjs';
import {mixedFixture,names} from './xl-choice-01-npc-mixed-fixture.mjs';
import {args} from './xl-choice-01-npc-transport-synthetic-fixture.mjs';
const byDomain=r=>Object.fromEntries(r.outcomes.map(o=>[o.domain,o]));
const total=(counts,k)=>Object.values(counts).reduce((n,v)=>n+(v[k]??0),0);
function assertProposals(r,f){assert(r.ok&&r.notEventAcknowledgement&&r.writes===0);assert.deepEqual(r.domainCounts,{housing:2,jobs:1,shopping:1,transport:1});const d=byDomain(r);assert.equal(r.outcomes.find(o=>o.eventId===f.blockedHousingEvent).status,'incomplete-bounded-candidate-scope');assert.equal(r.outcomes.find(o=>o.eventId===f.positiveHousingEvent).status,'proposal-only');for(const domain of ['jobs','shopping','transport'])assert.equal(d[domain].status,'proposal-only',JSON.stringify(d));for(const [k,id] of Object.entries(f.expected))assert.equal(d[k].optionId,id);assert(r.outcomes.every(p=>p.authorizesWrite===false&&p.authorizesEmployment===false&&p.authorizesDebit===false))}
test('single original SQLite two coherent roles four original read owners, independent domain preferences across 100/1000 mixed notifications and replay',async t=>{
 const samples=[],replays=[];
 for(const n of [100,1000]){
  const f=await mixedFixture(t,args,n/5),start=performance.now(),r=await reviewMixedNpcChoiceBurst(f.events(n),{domains:f.domains},A);assertProposals(r,f);
  assert.equal(r.inputEventCount,n);assert.equal(r.coalescedActorDomainCount,5);assert.equal(r.supersededOrDuplicateCount,n-5);
  const counts=f.count();assert.equal(total(counts,'sqlReads'),133);assert.equal(total(counts,'ownerReads'),9);assert.equal(total(counts,'candidateReads'),7);
  samples.push({events:n,elapsedMs:performance.now()-start,counts,totalSqlReads:total(counts,'sqlReads'),totalCandidateReads:total(counts,'candidateReads')});
  f.processed();const times=[];
  for(let i=0;i<n;i++){const start=performance.now(),rr=await reviewMixedNpcChoiceBurst(f.selection().map(e=>({...e,displayCalendar:i%2?'1999-02-01':'2009-02-01'})),{domains:f.domains},A);times.push(performance.now()-start);assert(rr.outcomes.every(o=>o.status==='already-processed-by-owner'))}
  const after=f.count();assert.equal(total(after,'sqlReads')-total(counts,'sqlReads'),15*n);assert.equal(total(after,'candidateReads'),7);assert.equal(after.transport.motionReads,counts.transport.motionReads);
  times.sort((a,b)=>a-b);replays.push({mixedBatches:n,eventsPerBatch:5,originalSqlReads:15*n,additionalCandidateReads:0,additionalMotionReads:0,p50:times[Math.floor((n-1)*.5)],p95:times[Math.floor((n-1)*.95)]});await f.assertUnchanged();
 }
 console.log(JSON.stringify({isolatedMixedOwners:samples,isolatedReplayBatches:replays,actualWrites:0,syntheticGraph:true}));
});
test('global mixed budget and cross-domain conflicting event ID deny before any original owner reads',async t=>{
 const f=await mixedFixture(t,args,2),mixed=f.selection(),bad=[mixed[0],{...mixed[1],eventId:mixed[0].eventId}];
 assert.equal((await reviewMixedNpcChoiceBurst(bad,{domains:f.domains},A)).code,'conflicting-owner-event-id');
 const over=Array.from({length:33},(_,i)=>({...mixed[i%4],actorKey:'fixture-actor-'+i,eventId:'fixture-event-'+i}));
 assert.equal((await reviewMixedNpcChoiceBurst(over,{domains:f.domains},A)).code,'too-many-owner-actor-domains');
 const edge=await reviewMixedNpcChoiceBurst(over.slice(0,32),{domains:{}},A);assert(edge.ok);assert.equal(edge.coalescedActorDomainCount,32);assert.equal(edge.outcomes.length,32);assert(edge.outcomes.every(o=>o.status==='domain-owner-unavailable'));
 assert.equal(total(f.count(),'ownerReads'),0);assert.equal(total(f.count(),'sqlReads'),0);await f.assertUnchanged();
});
test('per-domain error or expiry does not suppress independent original choices',async t=>{
 const f=await mixedFixture(t,args,2),jobScope=f.domains.jobs.readCandidateScope;
 f.domains.jobs.readCandidateScope=async(...q)=>{const r=await jobScope(...q);return {...r,candidates:r.candidates.map(c=>({...c,expiresAt:f.f.scope.worldMs}))}};
 f.domains.housing.readOwnedEvent=async()=>{throw Error('isolated owner unavailable')};
 const r=await reviewMixedNpcChoiceBurst(f.selection(),{domains:f.domains},A),d=byDomain(r);assert.equal(d.jobs.status,'incomplete-bounded-candidate-scope');assert.equal(d.housing.status,'owner-source-unavailable');assert.equal(d.shopping.status,'proposal-only');assert.equal(d.transport.status,'proposal-only');await f.assertUnchanged();
});
test('in-flight cancellation of one original domain returns promptly with three independent proposals; late owner response cannot read candidates',async t=>{
 const f=await mixedFixture(t,args,2),controller=new AbortController();let enter,release;
 const entered=new Promise(r=>enter=r),gate=new Promise(r=>release=r),old=f.domains.shopping.readOwnedEvent;
 f.domains.shopping.readOwnedEvent=async(...q)=>{enter();await gate;return old(...q)};
 const pending=reviewMixedNpcChoiceBurst(f.selection(),{domains:f.domains,signals:{shopping:controller.signal}},A);
 await entered;controller.abort();const r=await pending,d=byDomain(r);assert.equal(d.shopping.status,'domain-review-cancelled');for(const domain of ['jobs','housing','transport'])assert.equal(d[domain].status,'proposal-only');
 assert.equal(f.count().shopping.sqlReads,0);assert.equal(f.count().shopping.candidateReads,0);release();await new Promise(r=>setImmediate(r));assert.equal(f.count().shopping.sqlReads,0);assert.equal(f.count().shopping.candidateReads,0);await f.assertUnchanged();
});
test('cancelling in-flight original job proof read does not issue its later SQL or starve unrelated domains',async t=>{
 const f=await mixedFixture(t,args,2),controller=new AbortController();let enter,release;
 const entered=new Promise(r=>enter=r),gate=new Promise(r=>release=r),original=f.domains.jobs.proofReaders.readVerifiedBudget;
 f.domains.jobs.proofReaders={...f.domains.jobs.proofReaders,readVerifiedBudget:async(...q)=>{enter();await gate;return original(...q)}};
 const pending=reviewMixedNpcChoiceBurst(f.selection(),{domains:f.domains,signals:{jobs:controller.signal}},A);
 await entered;controller.abort();const r=await pending,d=byDomain(r);assert.equal(d.jobs.status,'domain-review-cancelled');for(const domain of ['housing','shopping','transport'])assert.equal(d[domain].status,'proposal-only');
 const sqlAtAbort=f.count().jobs.sqlReads;assert(sqlAtAbort>0);release();await new Promise(r=>setImmediate(r));assert.equal(f.count().jobs.sqlReads,sqlAtAbort);assert.equal(f.count().jobs.candidateReads,1);await f.assertUnchanged();
});

test('a stale actor domain clock is refused independently of other current owner reads',async t=>{
 const f=await mixedFixture(t,args,2),events=f.selection().map(e=>e.domain==='shopping'?{...e,worldMs:e.worldMs-1}:e);
 const r=await reviewMixedNpcChoiceBurst(events,{domains:f.domains},A),d=byDomain(r);assert.equal(d.shopping.status,'unverified-owner-state');assert.equal(f.count().shopping.candidateReads,0);for(const domain of ['jobs','housing','transport'])assert.equal(d[domain].status,'proposal-only');await f.assertUnchanged();
});
