// Exact original B22/B23 + A archive, four existing owner readers in same
// disposable original SQLite DB, primary current role and a separate
// no-current-housing-right role. All owner proofs/current motion synthetic.
import test from 'node:test';import assert from 'node:assert/strict';import {performance} from 'node:perf_hooks';
import {reviewMixedNpcChoiceBurst,npcMixedOwnerReadAuthority as A} from './xl-choice-01-npc-mixed-owner.mjs';
import {mixedFixture} from './xl-choice-01-npc-mixed-fixture.mjs';
import {args,originalHome,proofs} from './xl-choice-01-npc-transport-b-fixture.mjs';
const total=(counts,k)=>Object.values(counts).reduce((n,v)=>n+(v[k]??0),0);
const byDomain=r=>Object.fromEntries(r.outcomes.map(o=>[o.domain,o]));
test('actual original B A graph plus same SQLite original POP/job/shop/rent reads: mixed 100/1000 and replay',async t=>{
 const samples=[],replays=[];
 for(const n of [100,1000]){
  const f=await mixedFixture(t,args,n/5),start=performance.now(),r=await reviewMixedNpcChoiceBurst(f.events(n),{domains:f.domains},A),d=byDomain(r);
  assert(r.ok&&r.notEventAcknowledgement&&r.writes===0);assert.equal(r.coalescedActorDomainCount,5);assert.equal(r.supersededOrDuplicateCount,n-5);
  assert.equal(r.outcomes.find(o=>o.eventId===f.blockedHousingEvent).status,'incomplete-bounded-candidate-scope');assert.equal(r.outcomes.find(o=>o.eventId===f.positiveHousingEvent).status,'proposal-only');
  for(const domain of ['jobs','shopping','transport'])assert.equal(d[domain].status,'proposal-only',JSON.stringify(d));
  for(const [k,id] of Object.entries(f.expected))assert.equal(d[k].optionId,id);
  assert.deepEqual(d.transport.sourceReview.map(o=>o.staticRouteMetres),proofs.map(p=>p.distanceMetres));assert(d.transport.sourceReview.every(o=>!o.authorizesDeparture&&!o.authorizesPayment&&o.actualTravelTime===null));
  const counts=f.count();assert.equal(total(counts,'sqlReads'),141);assert.equal(total(counts,'ownerReads'),9);assert.equal(total(counts,'candidateReads'),7);
  samples.push({notifications:n,actorDomains:r.coalescedActorDomainCount,roles:f.roleCount,elapsedMs:performance.now()-start,counts,totalSqlReads:total(counts,'sqlReads'),totalCandidateReads:total(counts,'candidateReads')});
  f.processed();const times=[];
  for(let i=0;i<n;i++){const start=performance.now(),replay=await reviewMixedNpcChoiceBurst(f.selection().map(e=>({...e,displayCalendar:i%2?'1999-02-01':'2009-02-01'})),{domains:f.domains},A);times.push(performance.now()-start);assert(replay.outcomes.every(o=>o.status==='already-processed-by-owner'))}
  const after=f.count();assert.equal(total(after,'sqlReads')-total(counts,'sqlReads'),15*n);assert.equal(total(after,'candidateReads'),7);assert.equal(after.transport.motionReads,counts.transport.motionReads);
  times.sort((a,b)=>a-b);replays.push({mixedBatches:n,eventsPerBatch:5,originalSqlReads:15*n,additionalCandidateReads:0,additionalMotionReads:0,p50:times[Math.floor((n-1)*.5)],p95:times[Math.floor((n-1)*.95)]});await f.assertUnchanged();
 }
 console.log(JSON.stringify({actualOriginalHome:originalHome,sameRoleShoppingOrigin:originalHome,actualGraph:proofs.map(p=>({id:p.to.id,metres:p.distanceMetres,proofDigest:p.proofDigest})),independentRentalRole:true,actualOriginalMixedSamples:samples,isolatedReplayBatches:replays,actualWrites:0}));
});
test('actual graph retains current reviewed travel choice while one shopping owner is cancelled and another job quote expired',async t=>{
 const f=await mixedFixture(t,args,2),controller=new AbortController();let enter,release;const entered=new Promise(r=>enter=r),gate=new Promise(r=>release=r),read=f.domains.shopping.readOwnedEvent;
 f.domains.shopping.readOwnedEvent=async(...q)=>{enter();await gate;return read(...q)};
 const jobScope=f.domains.jobs.readCandidateScope;f.domains.jobs.readCandidateScope=async(...q)=>{const r=await jobScope(...q);return {...r,candidates:r.candidates.map(c=>({...c,expiresAt:f.f.scope.worldMs}))}};
 const pending=reviewMixedNpcChoiceBurst(f.selection(),{domains:f.domains,signals:{shopping:controller.signal}},A);await entered;controller.abort();const result=await pending,d=byDomain(result);
 assert.equal(d.shopping.status,'domain-review-cancelled');assert.equal(d.jobs.status,'incomplete-bounded-candidate-scope');assert.equal(d.housing.status,'proposal-only');assert.equal(d.transport.status,'proposal-only');
 assert.equal(d.transport.optionId,f.expected.transport);assert.equal(f.count().shopping.sqlReads,0);release();await new Promise(r=>setImmediate(r));assert.equal(f.count().shopping.sqlReads,0);await f.assertUnchanged();
});
