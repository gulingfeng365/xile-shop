import test from 'node:test';import assert from 'node:assert/strict';import {performance} from 'node:perf_hooks';
import {fixture} from './xl-choice-01-original-job-fixture.mjs';
import {reviewOriginalNpcShoppingEvents,npcOriginalShoppingReadAuthority as A} from './xl-choice-01-npc-shopping-owner.mjs';
import {quote} from '../society/model.mjs';import {firmFoodOffer} from '../commerce/household-shopping.mjs';
import {address,frontage} from '../../site/city2d-jobs.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
const entries=[address(0,6),frontage(0,0)],branchIndex=756;
const seedFirms=[{city:0,sector:6,open:true,stock:1,cash:100,owner:'isolated-owner-a',sites:[],name:'原主店隔离报价'},
 {city:0,sector:6,open:true,stock:14,cash:7000,owner:'isolated-owner-b',sites:[0],name:'原临街隔离报价'}];
const originalMap=expand(region(simulate(0)),0,()=>{});
const firms=Array.from({length:branchIndex+1},()=>({sites:[]}));firms[6]=seedFirms[0];firms[branchIndex]=seedFirms[1];originalMap.syncFronts(firms);
const sourceDoors=entries.map((entry,i)=>{
 const tile=originalMap.at(entry.i*width,originY(entry.j)),lot=tile.lots.find(l=>l.plotId===entry.id),door=tile.stops[entry.id];
 assert(lot&&Array.isArray(door));const idx=i?branchIndex:6;const local=[];local[idx]={...seedFirms[i],price:quote(seedFirms[i])};
 assert.equal(firmFoodOffer(lot,entry.id,local)?.price,quote(seedFirms[i]));
 return {doorId:entry.id,kind:'firm-food',firmIndex:idx,city:0,lot,point:door.slice(0,2)};
});
const install=f=>{
 f.raw.prepare('UPDATE society_entities SET body=? WHERE kind=\'firms\' AND entity_id=\'6\'').run(JSON.stringify(seedFirms[0]));
 f.raw.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('firms',String(branchIndex),f.scope.worldVersion,JSON.stringify(seedFirms[1]));
};
function direct(f,{revision=2,weights={totalCost:100},budget=100,mealsOnHand=1}={}){
 const q=f.rows[0].q,actor={ordinal:q.ordinal,cid:q.cid,generation:q.generation,revision:2},pin={epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,worldMs:q.worldMs,householdId:'fixture-hh',manifestId:'fixture-manifest'};
 const stateHash=f.raw.prepare('SELECT state_hash FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=?').get(q.epochId,q.epochAt,q.ordinal).state_hash;
 const event=n=>({eventId:'shopping-event-'+n,actorKey:q.cid,domain:'shopping',trigger:'need-changed',epochId:q.epochId,worldVersion:q.worldVersion,worldMs:q.worldMs,revision:n});
 let checkpoint={...event(revision),committed:true,q,ownerReceipt:'isolated-original-shopping-event',processedRevision:0,cooldownUntilWorldMs:0,memberRevision:2,memberEventRequestId:'fixture-original-pop-event-'+q.ordinal,candidateScopeVersion:'fixture-shopping-door-scope',regionId:'fixture-city-0',preferences:weights};
 let active=true,complete=true,ownerReads=0,needReads=0,candidateReads=0,sqlReads=0,doorReads=0,familyReads=0,ownerProofReads=0;
 const originId=sourceDoors[0].doorId,db={prepare(sql){assert.match(sql,/^\s*(SELECT|WITH|PRAGMA)/i);sqlReads++;return f.db.prepare(sql)}};
 const proof=(q,scope,rest)=>{ownerProofReads++;return {...q,verified:true,scope,proofId:'fixture-'+scope,...rest}};
 const doors=sourceDoors.map((d,i)=>({...d,actualEntrance:true,walkable:true,route:{reachable:true,originId,doorId:d.doorId,worldVersion:q.worldVersion,metres:i?90:0,arrivalMs:q.worldMs+(i?10000:0)},hours:i?{...pin,verified:true,scope:'formal-store-hours-v1',proofId:'fixture-branch-window',doorId:d.doorId,opensAt:q.worldMs-1000,closesAt:q.worldMs+30000}:null}));
 // Current presence/route/time windows are explicit synthetic independent
 // original owner receipts; map door lots/registration and quote function
 // are actual original game source. Not real walking or stock/live services.
 const householdOwners={readFamily:async()=>{familyReads++;return {pin,members:[{...actor,stateHash,lifeState:'active',age:25}]}},
  readBudget:async(_db,q)=>proof(q,'formal-household-discretionary-budget-v1',{actorMayPurchase:true,complete:true,available:budget,optional:0}),
  readHousing:async(_db,q)=>proof(q,'formal-current-household-housing-right-v1',{active:true,tenure:'rented',doorId:'fixture-home',city:0}),
  readMealInventory:async(_db,q)=>proof(q,'formal-household-meal-stock-v1',{complete:true,transferableMealUnits:mealsOnHand}),
  readPresence:async(_db,q)=>proof(q,'formal-current-actor-origin-v1',{onFoot:true,originId,city:0,motionRevision:1}),
  readDoors:async(_db,q)=>{doorReads++;return doors.map(d=>proof(q,'formal-map-door-route-v1',d))}};
 const deps={db,householdOwners,readOwnedEvent:async e=>{ownerReads++;return e.eventId===checkpoint.eventId?checkpoint:null},readShoppingNeed:async q=>{needReads++;return {...q,committed:true,source:'isolated-original-npc-shopping-need-owner',receiptId:'isolated-shopping-need',seekingPurchase:active,householdId:pin.householdId,manifestId:pin.manifestId,request:{days:1,requests:[]}}},
  readCandidateScope:async p=>{candidateReads++;return {authorized:true,complete,scopeKind:'owner-enumerated-exact-doors',version:checkpoint.candidateScopeVersion,q:p.q,ownerReceipt:p.ownerReceipt,needReceipt:p.needReceipt,regionId:p.regionId,pin,actor,doorIds:sourceDoors.map(d=>d.doorId),expiresAt:q.worldMs+30000}}};
 return {event,deps,doors,checkpoint:patch=>checkpoint={...checkpoint,...patch},inactive:()=>active=false,incomplete:()=>complete=false,counts:()=>({ownerReads,needReads,candidateReads,sqlReads,doorReads,familyReads,ownerProofReads})};
}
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
