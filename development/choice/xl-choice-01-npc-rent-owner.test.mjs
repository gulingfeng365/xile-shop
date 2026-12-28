import test from 'node:test';import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {fixture} from './xl-choice-01-original-job-fixture.mjs';
import {reviewOriginalNpcRentEvents,npcOriginalRentReadAuthority as A} from './xl-choice-01-npc-rent-owner.mjs';
import {homeMarketView,homeTerm} from '../society/home-market.mjs';
import catalogue from '../society/housing-supply/housing-supply-catalogue.json' with {type:'json'};
const direct=(f,{city=0,revision=2,weights={totalCost:100},incomeAmount=600,householdSize=2}={})=>{
 const q=f.rows[0].q,tick=100,scope={epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,tick},auth={authorityVerified:true,...scope},cid=q.cid;
 const state={now:q.worldMs,tick,people:{synthetic0:{homeRevision:2},other:{}},firms:{[city*12+9]:{open:true,cash:0}}};
 const actor={...auth,kind:'autonomous-synthetic-npc',approvalScope:'isolated-rental-planning',cid,generation:1},household={...auth,actorCid:cid,actorGeneration:1,householdId:'isolated-household',memberCount:householdSize,membersVerified:true};
 const income={...auth,householdId:household.householdId,actorCid:cid,source:'settled-household-net-income',completePeriod:true,periodShifts:homeTerm,currency:'联邦币',amount:incomeAmount};
 const account={...auth,cid,generation:1,currency:'联邦币',nativeMarketAccount:true,personKey:'synthetic0',availableBalance:100};
 const quotes=homeMarketView(state,account.personKey).quotes.filter(r=>catalogue.cities[city].listings.some(x=>x[0]===r[0])).sort((a,b)=>a[1]-b[1]);
 // Use actual distinct cheapest and most expensive original market units;
 // capacity comes solely from independent isolated rights/geometry proof.
 const chosen=[quotes[0],quotes.at(-1)];
 assert.equal(quotes.length,30);assert.deepEqual(new Set(quotes.map(r=>r[0])),new Set(catalogue.cities[city].listings.map(r=>r[0])));assert(chosen[0][1]<chosen[1][1]);
 const candidates=chosen.map((quote,i)=>{
  const [nativeMarketUnit,doorNumber,floor]=catalogue.cities[city].listings.find(x=>x[0]===quote[0]),door='road-'+doorNumber,homeId=door+'#'+floor+'01',floorKey=door+':'+floor;
  const unit={...auth,nativeMarketUnit,nativeMarketListingExact:true,door,homeId,floorKey,independentlyRegistered:true,currentGeometryVerified:true,verifiedBeds:householdSize+i*2};
  const rights={...auth,actorCid:cid,actorGeneration:1,homeId,floorKey,currentHousingRight:'none',existingPopResidents:0,existingNativeRights:0,formalPublicOccupancy:0,conflictingRecords:0};
  return {scope,state,actor,household,income,account,unit,rights,expiresAt:q.worldMs+30000};
 });
 const event=n=>({eventId:'rent-event-'+n,actorKey:cid,domain:'housing',trigger:'housing-right-changed',epochId:q.epochId,worldVersion:q.worldVersion,worldMs:q.worldMs,revision:n});
 let checkpoint={...event(revision),committed:true,q,ownerReceipt:'existing-rent-event',processedRevision:0,cooldownUntilWorldMs:0,memberRevision:2,memberEventRequestId:'fixture-original-pop-event-'+q.ordinal,candidateScopeVersion:'fixture-rent-source',regionId:'fixture-city-'+city,city,tick,preferences:weights};
 let active=true,complete=true,ownerReads=0,needReads=0,candidateReads=0,sqlReads=0,sourceRows=0;
 const deps={db:{prepare(sql){assert.match(sql,/^\s*(SELECT|WITH|PRAGMA)/i);sqlReads++;return f.db.prepare(sql)}},readOwnedEvent:async e=>{ownerReads++;return e.eventId===checkpoint.eventId?checkpoint:null},readRentNeed:async q=>{needReads++;return {...q,committed:true,source:'isolated-original-npc-rent-need-owner',receiptId:'isolated-rent-need',tick,seekingRental:active,householdSize}},readCandidateScope:async p=>{candidateReads++;sourceRows+=candidates.length;return {authorized:true,complete,version:checkpoint.candidateScopeVersion,q:p.q,ownerReceipt:p.ownerReceipt,needReceipt:p.needReceipt,regionId:p.regionId,city,state,actor,household,income,account,candidates}}};
 return {event,deps,candidates,state,chosen,checkpoint:patch=>checkpoint={...checkpoint,...patch},inactive:()=>active=false,incomplete:()=>complete=false,counts:()=>({ownerReads,needReads,candidateReads,sqlReads,sourceRows})};
};
test('actual original native market catalogue all 63 cities, isolated current POP role, independent cost/bed choice and no state write',async t=>{
 const f=await fixture(t,{npcEvent:true}),g=await fixture(t,{alternateMember:true,npcEvent:true}),seen=new Set();
 for(let city=0;city<63;city++){
  const a=direct(f,{city,weights:{totalCost:100}}),b=direct(g,{city,weights:{bedCapacity:100}}),beforeA=JSON.stringify(a.state),beforeB=JSON.stringify(b.state);
  const [x,y]=await Promise.all([reviewOriginalNpcRentEvents([a.event(2)],a.deps,A),reviewOriginalNpcRentEvents([b.event(2)],b.deps,A)]);
  assert.equal(x.outcomes[0].status,'proposal-only',JSON.stringify(x));assert.equal(y.outcomes[0].status,'proposal-only',JSON.stringify(y));
  assert.equal(x.outcomes[0].optionId,'native-rent:'+a.chosen[0][0]);assert.equal(y.outcomes[0].optionId,'native-rent:'+b.chosen[1][0]);assert.notEqual(x.outcomes[0].optionId,y.outcomes[0].optionId);
  seen.add(x.outcomes[0].optionId);seen.add(y.outcomes[0].optionId);assert.equal(x.writes+y.writes,0);assert.equal(JSON.stringify(a.state),beforeA);assert.equal(JSON.stringify(b.state),beforeB);
 }
 assert.equal(seen.size,126);assert.equal(f.receipts().length+g.receipts().length,0);assert.equal(await f.currentOccupation(),null);
 console.log(JSON.stringify({actualOriginalCities:63,originalMarketCatalogueUnitsRead:1890,distinctOriginalMarketUnitsReviewed:126,syntheticRoles:2,actualLeases:0,actualPayments:0}));
});
test('unknown rights, missing owner, mixed private source, low income, existing lease and household fit are not available',async t=>{
 const f=await fixture(t,{npcEvent:true});
 for(const mutate of [
  a=>a.candidates[0].rights.authorityVerified=false,
  a=>a.candidates[0].unit.currentGeometryVerified=false,
  a=>a.candidates[0].state={...a.state},
  a=>a.candidates[0].income.source='model-income',
  a=>a.checkpoint({memberEventRequestId:'other-receipt'}),
  a=>a.incomplete(),
  a=>a.candidates[0].account.availableBalance=0,
  a=>a.state.people.synthetic0.lease={unit:3,until:101}
 ]){const a=direct(f);mutate(a);const r=await reviewOriginalNpcRentEvents([a.event(2)],a.deps,A);assert.notEqual(r.outcomes[0].status,'proposal-only')}
 const limited=direct(f);limited.candidates[0].income.amount=Math.ceil(limited.chosen[0][1]/0.3);const affordable=await reviewOriginalNpcRentEvents([limited.event(2)],limited.deps,A);assert.equal(affordable.outcomes[0].optionId,'native-rent:'+limited.chosen[0][0]);
 const small=direct(f);small.candidates[0].unit.verifiedBeds=1;const fit=await reviewOriginalNpcRentEvents([small.event(2)],small.deps,A);assert.equal(fit.outcomes[0].optionId,'native-rent:'+small.chosen[1][0]);
 const poor=direct(f,{incomeAmount:100});assert.notEqual((await reviewOriginalNpcRentEvents([poor.event(2)],poor.deps,A)).outcomes[0].status,'proposal-only');
});
test('100/1000 original event burst and separate repeat samples: bounded original source, cooldown/labels do not reopen',async t=>{
 const f=await fixture(t,{npcEvent:true}),samples=[],replays=[],changes=()=>f.raw.prepare('SELECT total_changes() n').get().n,before=changes();
 for(const n of [100,1000]){
  const a=direct(f,{revision:n}),events=Array.from({length:n},(_,i)=>a.event(i+1)),start=performance.now(),r=await reviewOriginalNpcRentEvents(events,a.deps,A);
  assert.equal(r.outcomes[0].status,'proposal-only');assert.equal(r.coalescedActorDomainCount,1);assert.equal(r.supersededOrDuplicateCount,n-1);
  assert.deepEqual(a.counts(),{ownerReads:2,needReads:2,candidateReads:1,sqlReads:6,sourceRows:2});samples.push({events:n,elapsedMs:performance.now()-start,...a.counts()});
  a.checkpoint({processedRevision:n});const times=[];for(let i=0;i<n;i++){const start=performance.now(),again=await reviewOriginalNpcRentEvents([{...a.event(n),displayCalendar:i%2?'1999-02-01':'2009-02-01'}],a.deps,A);times.push(performance.now()-start);assert.equal(again.outcomes[0].status,'already-processed-by-owner')}
  times.sort((a,b)=>a-b);assert.equal(a.counts().candidateReads,1);assert.equal(a.counts().sqlReads,6+3*n);replays.push({batches:n,additionalSqlReads:3*n,additionalCandidateReads:0,p50:times[Math.floor((n-1)*.5)],p95:times[Math.floor((n-1)*.95)]});
  a.checkpoint({processedRevision:0,cooldownUntilWorldMs:f.scope.worldMs+1});assert.equal((await reviewOriginalNpcRentEvents([a.event(n)],a.deps,A)).outcomes[0].status,'cooldown-active');
  a.checkpoint({cooldownUntilWorldMs:0});a.inactive();assert.equal((await reviewOriginalNpcRentEvents([a.event(n)],a.deps,A)).outcomes[0].status,'no-verified-active-need');assert.equal(a.counts().candidateReads,1);
 }
 assert.equal(changes(),before);console.log(JSON.stringify({isolatedOriginalRentEvents:samples,isolatedOriginalReplayBatches:replays,actualWrites:0}));
});
