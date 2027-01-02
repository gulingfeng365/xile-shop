// Opt-in exact original B22/B23 + A archive and original formal motion read
// using explicitly synthetic isolated current role and dynamic owner proofs.
import test from 'node:test';import assert from 'node:assert/strict';import {performance} from 'node:perf_hooks';
import {readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import path from 'node:path';
import {fixture} from './xl-choice-01-original-job-fixture.mjs';
import {transportFixture} from './xl-choice-01-npc-transport-fixture.mjs';
import {reviewOriginalNpcTransportEvents,npcOriginalTransportReadAuthority as A} from './xl-choice-01-npc-transport-owner.mjs';
import {args,originalHome,ids,proofs,intercityService} from './xl-choice-01-npc-transport-b-fixture.mjs';
test('actual original B22/23 same-home graph and independent fixture current traversal, no automatic departure',async t=>{
 const f=await fixture(t,{npcEvent:true}),a=transportFixture(f,args),before=f.raw.prepare('SELECT total_changes() n').get().n;
 const run=()=>reviewOriginalNpcTransportEvents([a.event(2)],a.deps,A);
 let r=await run();assert.equal(r.outcomes[0].status,'incomplete-bounded-candidate-scope');assert.deepEqual(r.outcomes[0].sourceReview.map(o=>o.staticRouteMetres),proofs.map(p=>p.distanceMetres));assert(r.outcomes[0].sourceReview.every(o=>o.status==='static-only'&&o.estimatedDurationMs===null&&!o.authorizesDeparture));
 a.activateDynamic([ids[0]]);r=await run();assert.equal(r.outcomes[0].status,'incomplete-bounded-candidate-scope');assert.equal(r.outcomes[0].sourceReview.filter(o=>o.status==='current-verified').length,1);
 a.activateDynamic(ids);r=await run();assert.equal(r.outcomes[0].status,'proposal-only');assert.equal(r.outcomes[0].optionId,ids[0]);assert(r.outcomes[0].sourceReview.every(o=>o.formalArrival===false&&!o.authorizesPayment));assert.equal(f.raw.prepare('SELECT total_changes() n').get().n,before);
 console.log(JSON.stringify({actualOriginalHome:originalHome,actualOriginalSourceProofs:proofs.map(p=>({target:p.to.id,metres:p.distanceMetres,proofDigest:p.proofDigest})),syntheticCurrentTraversalOnly:true,actualTravel:null,actualWrites:0}));
});
test('actual B23 T0073 different exact original home station-marker review remains incomplete, never current or fare',async t=>{
 const f=await fixture(t,{npcEvent:true,alternateMember:true}),lineId=JSON.stringify(['大巴','城际 T0073',['云岭市','晨港市']]),from='road-566713310',to='road-263042600',p=intercityService.prove(intercityService.query(from,to,lineId,0,1));
 assert.equal(p.status,'original-station-walks-and-line-source-review-only');
 const a=transportFixture(f,{...args,origin:p.from,targets:[p.to],proofs:[p],kind:'intercity-station',lineId}),before=f.raw.prepare('SELECT total_changes() n').get().n;
 const r=await reviewOriginalNpcTransportEvents([a.event(2)],a.deps,A);assert.equal(r.outcomes[0].status,'incomplete-bounded-candidate-scope');assert.equal(r.outcomes[0].sourceReview[0].status,'station-access-only');assert(Math.abs(r.outcomes[0].sourceReview[0].stationAccessMetres-p.localWalkingMetres)<1e-6);assert.equal(r.outcomes[0].sourceReview[0].estimatedDurationMs,null);assert.equal(r.outcomes[0].sourceReview[0].authorizesPayment,false);assert.equal(f.raw.prepare('SELECT total_changes() n').get().n,before);
 console.log(JSON.stringify({actualOriginalSeparateHome:from,target:to,lineId,stationAccessMetres:p.localWalkingMetres,proofDigest:p.proofDigest,completeJourneyPath:p.completeJourneyPath,actualDeparture:null,actualWrites:0}));
});
test('actual original B graph 100/1000 notifications and replay batches, no new motion',async t=>{
 const samples=[],replays=[];
 for(const n of [100,1000]){
  const f=await fixture(t,{npcEvent:true}),a=transportFixture(f,{...args,revision:n});a.activateDynamic(ids);const before=f.raw.prepare('SELECT total_changes() n').get().n;
  const events=Array.from({length:n},(_,i)=>a.event(i+1)),start=performance.now(),r=await reviewOriginalNpcTransportEvents(events,a.deps,A);assert.equal(r.outcomes[0].status,'proposal-only');assert.equal(r.outcomes[0].optionId,ids[0]);assert.equal(r.supersededOrDuplicateCount,n-1);
  const counts=a.counts();assert.equal(counts.candidateReads,2);assert.equal(counts.motionReads,10);assert.equal(counts.sqlReads,26);samples.push({events:n,elapsedMs:performance.now()-start,...counts});
  a.checkpoint({processedRevision:n});const times=[];for(let i=0;i<n;i++){const start=performance.now(),again=await reviewOriginalNpcTransportEvents([{...a.event(n),displayCalendar:i%2?'1999-02-01':'2009-02-01'}],a.deps,A);times.push(performance.now()-start);assert.equal(again.outcomes[0].status,'already-processed-by-owner')}
  times.sort((a,b)=>a-b);assert.equal(a.counts().sqlReads,26+3*n);assert.equal(a.counts().motionReads,10);assert.equal(a.counts().candidateReads,2);assert.equal(f.raw.prepare('SELECT total_changes() n').get().n,before);
  replays.push({batches:n,additionalSqlReads:3*n,additionalMotionReads:0,additionalCandidateReads:0,p50:times[Math.floor((n-1)*.5)],p95:times[Math.floor((n-1)*.95)]});
 }
 console.log(JSON.stringify({actualOriginalGraphSamples:samples,isolatedOriginalReplayBatches:replays,actualWrites:0}));
});
