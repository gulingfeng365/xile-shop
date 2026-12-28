import test from 'node:test';import assert from 'node:assert/strict';
import {fixture,A,B} from './xl-choice-01-original-counter-fixture.mjs';
import {syntheticDirectory,playerCounterFixture} from './xl-choice-01-player-counter-basket-fixture.mjs';
import {basketQuery} from './xl-choice-01-basket.mjs';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
import {choiceReadAuthority as C} from './xl-choice-01-core.mjs';
test('actual original Worker two registered stores same single serving, all declared scope minimum and explicit non-lowest original single-sale only',async t=>{
 const f=await fixture(t),d=syntheticDirectory();await f.changePrice(B,25);const x=playerCounterFixture(f,d.dir);
 const initial=await x.search({mode:'self',limit:1});assert(initial.ok);assert.equal(initial.matched,2);assert.equal(initial.lowestTotalCost,18);assert(initial.nextCursor);
 const next=await x.search({mode:'self',limit:1,cursor:initial.nextCursor});assert(next.ok);assert.equal(next.lowestTotalCost,18);
 assert.equal(f.debits().length,0);assert.equal(f.balance(f.buyer),100);
 const q=await basketQuery(x.basket),c=createChoiceInteraction({storageKey:'isolated-exact-counter-basket',initialQueries:{shopping:q.queryKey},
  api:{readScope:async()=>x.scope(),searchOptions:v=>x.reader.search(v,C),getOptionDetails:v=>x.reader.getOptionDetails(v,C),validateSelection:v=>x.reader.validateSelection(v,C)}});
 await c.search();assert.equal(c.getState().result.lowestTotalCost,18);c.select(B);assert.equal(c.getState().selected.metrics.totalCost,25);await c.validate();assert.equal(c.getState().canConfirm,false);assert.match(c.getState().status,/原逐行原子结算能力未接入/);await c.confirm();assert.equal(f.debits().length,0);
 // Deliberately re-enter the existing original single-serving workflow,
 // re-read its current price at the chosen original counter, not the
 // generic exact basket or stale quote. Original request replay exact.
 f.move(B);await f.c.search();f.c.select(B);await f.c.validate();assert(f.c.getState().canConfirm);await f.c.confirm();assert(f.c.getState().confirmed);
 assert.equal(f.debits().length,1);assert.equal(f.debits()[0].delta,-25);assert.equal(f.balance(f.buyer),75);
 const replay=await f.read(f.buyer,f.attempted[0]);assert.equal(replay.replay,true);assert.equal(replay.enterprises[B].stock,5);assert.equal(f.debits().length,1);
});
test('exact original qty/spec, no consumer delivery, incomplete scope and missing pickup evidence do not manufacture basket total',async t=>{
 const f=await fixture(t),d=syntheticDirectory();
 for(const [q,reason] of [[{quantity:2},'original-counter-single-serving-only'],[{specificationId:'wrong-spec'},'original-counter-single-serving-only'],[{fulfillment:'delivery'},'original-counter-no-consumer-delivery']]){
  const x=playerCounterFixture(f,d.dir,q),r=await x.search();assert.equal(r.lowestTotalCost,null);assert(r.options.every(o=>o.availability!=='available'&&o.metrics.totalCost===null&&o.reason===reason));
 }
 const missing=playerCounterFixture(f,d.dir);missing.disableProof();const r=await missing.search();assert.equal(r.lowestTotalCost,null);assert(r.options.every(o=>o.availability==='unknown'));
 const partial=playerCounterFixture(f,d.dir,{complete:false}),p=await partial.search();assert.equal(p.complete,false);assert.equal(p.lowestTotalCost,null);assert(p.options.every(o=>o.availability==='available'));
 const omitted=playerCounterFixture(f,d.dir,{storeIds:[A]}),o=await omitted.search();assert.equal(o.matched,1);assert.equal(o.complete,false);assert.equal(o.lowestTotalCost,null);assert.equal(o.options[0].availability,'available');
 assert.equal(f.debits().length,0);
});
test('public archive pin change invalidates old cursor/selection and public candidate-only has no current quote',async t=>{
 const f=await fixture(t),d=syntheticDirectory(),x=playerCounterFixture(f,d.dir);
 const old=await x.search({limit:1});assert(old.nextCursor);const selected=old.options[0];
 d.change();x.includeHall();
 const r=await x.search();assert.equal(r.matched,3);assert.equal(r.lowestTotalCost,null);const mall=r.options.find(o=>o.id==='road-965959729');assert.equal(mall.availability,'unknown');assert.equal(mall.metrics.totalCost,null);assert.equal(mall.reason,'original-counter-public-identity-only');
 const stale=await x.validate(selected.id,selected.version);assert.equal(stale.ok,false);assert.equal(stale.code,'selection-changed');assert.notEqual(stale.option.version,selected.version);
 assert.equal((await x.search({limit:1,cursor:old.nextCursor})).code,'cursor-stale');
 x.staleRegistry('1'.repeat(64));assert.equal((await x.search()).ok,false);assert.equal(f.debits().length,0);
});
test('owner price changes between current snapshot reads, or global pin changes during private read, rejects rather than combining',async t=>{
 const f=await fixture(t),d=syntheticDirectory(),x=playerCounterFixture(f,d.dir);
 x.afterStateRead(async n=>{if(n===1)await f.changePrice(B,24)});assert.equal((await x.search()).ok,false);assert.equal(f.debits().length,0);
 const y=playerCounterFixture(f,d.dir);y.afterStateRead(async n=>{if(n===1)d.change()});assert.equal((await y.search()).ok,false);assert.equal(f.debits().length,0);
});

test('new original Worker stock/operating/actor budget read excludes unavailable stores without inventing delivery',async t=>{
 const f=await fixture(t),d=syntheticDirectory(),x=playerCounterFixture(f,d.dir);
 await f.changePrice(B,150);let r=await x.search();assert.equal(r.lowestTotalCost,18);assert.equal(r.options.find(o=>o.id===B).availability,'unavailable');assert.equal(r.options.find(o=>o.id===B).reason,'original-counter-buyer-condition-not-met');
 await f.changePrice(B,18);for(let i=0;i<6;i++)await f.fillCompetitor(f.competitors[i],B,i);
 r=await x.search();assert.equal(r.lowestTotalCost,18);const empty=r.options.find(o=>o.id===B);assert.equal(empty.availability,'unavailable');assert.equal(empty.orderLines[0].availableStock,0);
 f.stand(f.owners[0],A);await f.read(f.owners[0],f.command(A,'close','choice-fixture-close-A'));
 r=await x.search();assert.equal(r.lowestTotalCost,null);assert(r.options.every(o=>o.availability==='unavailable'));
 assert.equal(f.debits().length,0);assert.equal(f.balance(f.buyer),100);
});
