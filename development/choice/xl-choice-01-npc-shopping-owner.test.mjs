import test from 'node:test';import assert from 'node:assert/strict';import {performance} from 'node:perf_hooks';
import {fixture} from './xl-choice-01-original-job-fixture.mjs';
import {reviewOriginalNpcShoppingEvents,npcOriginalShoppingReadAuthority as A} from './xl-choice-01-npc-shopping-owner.mjs';
import {quote} from '../society/model.mjs';import {firmFoodOffer} from '../commerce/household-shopping.mjs';
import {address,frontage} from '../../site/city2d-jobs.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {direct,install,seedFirms,sourceDoors,branchIndex} from './xl-choice-01-npc-shopping-fixture.mjs';
test('actual original registered source door lots and original firm SQL quotes, two distinct isolated POP role preferences',async t=>{
 const f=await fixture(t,{npcEvent:true}),g=await fixture(t,{npcEvent:true,alternateMember:true});install(f);install(g);
 const a=direct(f,{weights:{totalCost:100}}),b=direct(g,{weights:{metres:100}});
 const changes=x=>x.raw.prepare('SELECT total_changes() n').get().n,fa=changes(f),ga=changes(g);
 const x=await reviewOriginalNpcShoppingEvents([a.event(2)],a.deps,A),y=await reviewOriginalNpcShoppingEvents([b.event(2)],b.deps,A);
 assert.equal(x.outcomes[0].status,'proposal-only',JSON.stringify(x));assert.equal(y.outcomes[0].status,'proposal-only',JSON.stringify(y));
 assert.equal(x.outcomes[0].optionId,sourceDoors[1].doorId);assert.equal(y.outcomes[0].optionId,sourceDoors[0].doorId);
 assert.equal(changes(f),fa);assert.equal(changes(g),ga);assert.equal(f.receipts().length+g.receipts().length,0);
 console.log(JSON.stringify({actualOriginalDoorIds:sourceDoors.map(d=>d.doorId),actualOriginalDoorCoordinates:sourceDoors.map(d=>d.point),exactOriginalFormulaPrices:seedFirms.map(quote),isolatedRoleCount:2,currentMotionSynthetic:true,actualPurchase:0}));
});
test('unverified whole-household budget, stock-hours/presence/owner mismatch or partial needs never claim complete selection',async t=>{
 const f=await fixture(t,{npcEvent:true});install(f);
 for(const mutate of [a=>a.incomplete(),a=>a.checkpoint({memberEventRequestId:'wrong-owner'}),a=>a.doors[1].hours=null,a=>a.doors[1].actualEntrance=false,
  a=>{const prev=a.deps.householdOwners.readBudget;a.deps.householdOwners.readBudget=async(...q)=>({...await prev(...q),complete:false})},
  a=>{const prev=a.deps.householdOwners.readPresence;a.deps.householdOwners.readPresence=async(...q)=>({...await prev(...q),onFoot:false})},
  a=>{const prev=a.deps.householdOwners.readDoors;a.deps.householdOwners.readDoors=async(...q)=>(await prev(...q)).slice(0,1)}]){
  const a=direct(f);mutate(a);assert.notEqual((await reviewOriginalNpcShoppingEvents([a.event(2)],a.deps,A)).outcomes[0].status,'proposal-only');
 }
 const changed=direct(f),readBudget=changed.deps.householdOwners.readBudget;let reads=0;
 changed.deps.householdOwners.readBudget=async(...args)=>({...await readBudget(...args),available:++reads<=2?100:99});
 assert.equal((await reviewOriginalNpcShoppingEvents([changed.event(2)],changed.deps,A)).outcomes[0].status,'incomplete-bounded-candidate-scope');
 const scopeChanged=direct(f),readScope=scopeChanged.deps.readCandidateScope;let scopeReads=0;scopeChanged.deps.readCandidateScope=async(...args)=>({...await readScope(...args),version:++scopeReads===1?'fixture-shopping-door-scope':'changed'});
 assert.equal((await reviewOriginalNpcShoppingEvents([scopeChanged.event(2)],scopeChanged.deps,A)).outcomes[0].status,'incomplete-bounded-candidate-scope');
 const poor=direct(f,{budget:5}),partial=direct(f,{mealsOnHand:0}),full=direct(f,{mealsOnHand:2});
 for(const a of [poor,partial,full])assert.notEqual((await reviewOriginalNpcShoppingEvents([a.event(2)],a.deps,A)).outcomes[0].status,'proposal-only');
 // Changed original stock and stopped firm in exact source rows, not
 // headline catalogue. Neither can substitute an unknown alternate.
 f.raw.prepare('UPDATE society_entities SET body=? WHERE kind=\'firms\' AND entity_id=\'6\'').run(JSON.stringify({...seedFirms[0],stock:0}));
 const outOfStock=direct(f,{weights:{metres:100}});const next=await reviewOriginalNpcShoppingEvents([outOfStock.event(2)],outOfStock.deps,A);assert.equal(next.outcomes[0].optionId,sourceDoors[1].doorId);
 f.raw.prepare('UPDATE society_entities SET body=? WHERE kind=\'firms\' AND entity_id=?').run(JSON.stringify({...seedFirms[1],open:false}),String(branchIndex));
 const unavailable=direct(f);assert.notEqual((await reviewOriginalNpcShoppingEvents([unavailable.event(2)],unavailable.deps,A)).outcomes[0].status,'proposal-only');
 assert.equal(f.receipts().length,0);
 // Original SQL quote changes during that same per-door original owner
 // read. A synthetic external source mutation is not a G write.
 f.raw.prepare('UPDATE society_entities SET body=? WHERE kind=\'firms\' AND entity_id=\'6\'').run(JSON.stringify(seedFirms[0]));
 f.raw.prepare('UPDATE society_entities SET body=? WHERE kind=\'firms\' AND entity_id=?').run(JSON.stringify(seedFirms[1]),String(branchIndex));
 const raced=direct(f),readDoors=raced.deps.householdOwners.readDoors;let pass=0;
 raced.deps.householdOwners.readDoors=async(...args)=>{const value=await readDoors(...args);if(++pass===2)f.raw.prepare('UPDATE society_entities SET body=? WHERE kind=\'firms\' AND entity_id=\'6\'').run(JSON.stringify({...seedFirms[0],stock:0}));return value};
 assert.equal((await reviewOriginalNpcShoppingEvents([raced.event(2)],raced.deps,A)).outcomes[0].status,'incomplete-bounded-candidate-scope');
 assert.equal(f.receipts().length,0);
});
test('100/1000 burst plus independent already-processed batches keep original read cost bounded and no automatic purchasing',async t=>{
 const f=await fixture(t,{npcEvent:true});install(f);
 const samples=[],replays=[],changes=()=>f.raw.prepare('SELECT total_changes() n').get().n,before=changes();
 for(const n of [100,1000]){
  const a=direct(f,{revision:n}),events=Array.from({length:n},(_,i)=>a.event(i+1)),start=performance.now(),r=await reviewOriginalNpcShoppingEvents(events,a.deps,A),counts=a.counts();
  assert.equal(r.outcomes[0].status,'proposal-only');assert.equal(r.coalescedActorDomainCount,1);assert.equal(r.supersededOrDuplicateCount,n-1);
  assert.equal(counts.ownerReads,2);assert.equal(counts.needReads,2);assert.equal(counts.candidateReads,2);assert.equal(counts.doorReads,4);assert.equal(counts.familyReads,4);assert.equal(counts.sqlReads,16);
  samples.push({events:n,elapsedMs:performance.now()-start,...counts});
  a.checkpoint({processedRevision:n});const times=[];
  for(let i=0;i<n;i++){const start=performance.now(),again=await reviewOriginalNpcShoppingEvents([{...a.event(n),displayCalendar:i%2?'1999-02-01':'2009-02-01'}],a.deps,A);times.push(performance.now()-start);assert.equal(again.outcomes[0].status,'already-processed-by-owner')}
  times.sort((a,b)=>a-b);assert.equal(a.counts().candidateReads,2);assert.equal(a.counts().sqlReads,16+3*n);
  replays.push({batches:n,additionalSqlReads:3*n,additionalCandidateReads:0,p50:times[Math.floor((n-1)*.5)],p95:times[Math.floor((n-1)*.95)]});
  a.checkpoint({processedRevision:0,cooldownUntilWorldMs:f.scope.worldMs+1});assert.equal((await reviewOriginalNpcShoppingEvents([a.event(n)],a.deps,A)).outcomes[0].status,'cooldown-active');a.checkpoint({cooldownUntilWorldMs:0});a.inactive();assert.equal((await reviewOriginalNpcShoppingEvents([a.event(n)],a.deps,A)).outcomes[0].status,'no-verified-active-need');assert.equal(a.counts().candidateReads,2);
 }
 assert.equal(changes(),before);assert.equal(f.receipts().length,0);console.log(JSON.stringify({isolatedOriginalShoppingEvents:samples,isolatedOriginalReplayBatches:replays,actualWrites:0}));
});
