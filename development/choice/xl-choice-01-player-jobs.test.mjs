import test from 'node:test';import assert from 'node:assert/strict';
import {playerJobsFixture,lowId,highId,routeM} from './xl-choice-01-player-jobs-fixture.mjs';
import {originalPlayerJobsQuery} from './xl-choice-01-player-jobs.mjs';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
import {choiceReadAuthority as C} from './xl-choice-01-core.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
function interaction(f){
 const c=createChoiceInteraction({storageKey:'isolated-original-player-job-read',initialQueries:{jobs:originalPlayerJobsQuery},api:{readScope:async()=>f.scope(),searchOptions:q=>f.reader.search(q,C),getOptionDetails:q=>f.reader.getOptionDetails(q,C),validateSelection:q=>f.reader.validateSelection(q,C)}});c.setDomain('jobs');return c
}
test('actual original player Worker all city firms, exact role wages and self-selected non-highest via existing explicit original apply, no auto or pay',async t=>{
 const f=await playerJobsFixture(t),r=await f.search({limit:1});assert(r.ok&&r.complete&&r.nextCursor);assert.equal(r.matched,60);assert.equal(r.highestWage,14);assert.equal(r.options[0].id,highId);assert.equal(r.options[0].metrics.workMs,shiftMs);
 const named=await f.search({query:'  工程师  '});assert(!named.ok);const exact=await f.search({query:'工程师'});assert.equal(exact.highestWage,14);assert(exact.options.every(o=>o.label.includes('工程师')));
 const next=await f.search({limit:1,cursor:r.nextCursor});assert.equal(next.options[0].id,lowId);assert.equal(next.highestWage,14);
 const commute=await f.search({preferences:{wage:1,commuteMetres:100}});assert.equal(commute.options[0].id,lowId);assert.equal(commute.options[0].metrics.commuteMetres,0);
 const high=commute.options.find(o=>o.id===highId);assert.equal(high.metrics.commuteMetres,routeM);assert.equal(high.metrics.commuteMs,null);assert.equal(routeM,null);
 const c=interaction(f);await c.search();c.select(lowId);await c.validate();assert.equal(c.getState().canConfirm,false);await c.confirm();assert.equal(f.receipts().length,0);assert.equal((await f.read()).me.firm,null);
 // Separate original explicit player apply. Not an NPC candidate writer.
 const command=f.app(6,0),applied=await f.read(f.person,command);assert.equal(applied.me.firm,6);assert.equal(applied.me.role,0);assert.equal(applied.me.work,null);assert.equal(applied.account.deposit,100);assert.equal(applied.firms[6].cash,100);assert.equal(applied.firms[6].staff.filter(r=>r===0).length,1);
 const replay=await f.read(f.person,command);assert.equal(replay.replay,true);assert.equal(replay.firms[6].staff.filter(r=>r===0).length,1);assert.equal(f.receipts().length,1);assert.equal(f.receipts()[0].delta,0);assert.equal(f.balance(),100);
});
test('source omissions and possibly qualifying unknown hard commute cannot establish complete highest',async t=>{
 const f=await playerJobsFixture(t),r=await f.search({filters:{commuteMetres:10}});assert.equal(r.highestWage,null);assert.equal(r.knownAvailableSubsetMaxWage,12);assert(r.uncertainFilterCount>0);
 const complete=await f.search({limit:1});f.omit();const incomplete=await f.search({limit:1});assert.equal(incomplete.complete,false);assert.equal(incomplete.matched,55);assert.equal(incomplete.highestWage,null);assert.equal(incomplete.knownAvailableSubsetMaxWage,12);
 assert.equal((await f.search({cursor:complete.nextCursor,limit:1})).code,'cursor-stale');assert.equal(f.receipts().length,0);
});
test('original qualification exam changed, slot occupied or unverified wage funds fails fresh candidate, original apply rejects actual exam/occupancy',async t=>{
 const f=await playerJobsFixture(t),r=await f.search(),high=r.options.find(o=>o.id===highId),low=r.options.find(o=>o.id===lowId);
 f.edit(s=>{delete s.people[f.person.id].certificates['7-1']});const changed=await f.validate(highId,high.version);assert.equal(changed.ok,false);assert.equal(changed.option.availability,'unavailable');assert.equal(changed.option.reason,'original-player-exam-required');
 const denied=await f.request(f.person,f.app(7,1,'isolated-original-exam-denied'));assert.notEqual(denied.status,200);assert.equal((await f.read()).me.firm,null);
 await f.read(f.competitor,f.app(6,0,'isolated-competitor-job'));
 const fresh=await f.search({limit:100});assert(fresh.ok);assert.equal(fresh.options.find(o=>o.id===lowId).reason,'original-player-role-occupied');
 const occupied=await f.request(f.person,f.app(6,0,'isolated-original-occupied-denied'));assert.notEqual(occupied.status,200);assert.equal(f.receipts().length,0);assert.equal(f.balance(),100);
 f.edit(s=>{s.people[f.person.id].certificates['7-1']=true;s.firms[7].cash=1});const funded=await f.search({limit:100});assert.equal(funded.highestWage,null);assert.equal(funded.options.find(o=>o.id===highId).reason,'original-player-wage-budget-insufficient');assert.equal((await f.read()).me.firm,null);
});
test('private owner state change without world version mid-snapshot rejects; another actor or unknown funds never becomes highest',async t=>{
 const f=await playerJobsFixture(t);
 f.afterRead(n=>{if(n===1)f.edit(s=>{s.firms[7].cash=1})});assert.equal((await f.search()).ok,false);
 f.afterRead(null);f.edit(s=>{delete s.firms[7].cash});const uncertain=await f.search({limit:100});assert.equal(uncertain.highestWage,null);assert.equal(uncertain.knownAvailableSubsetMaxWage,12);assert.equal(uncertain.options.find(o=>o.id===highId).availability,'unknown');
 const wrong=await f.reader.search({domain:'jobs',scope:{...f.scope(),actorScope:'foreign-fixture-role'},query:originalPlayerJobsQuery},C);assert(!wrong.ok);assert.equal(f.receipts().length,0);
});

test('actual original founder registers extra same-city company, all five original player slots included and omission blocks scope high',async t=>{
 const f=await playerJobsFixture(t),before=await f.read();
 const founded=await f.read(f.employer,{type:'found',city:0,sector:6,name:'隔离求职登记店',request:'isolated-original-founder'}),i=founded.firms.length-1;
 assert.equal(founded.firms.length,before.firms.length+1);assert.equal(founded.firms[i].city,0);assert.equal(founded.firms[i].name,'隔离求职登记店');
 const full=await f.search({limit:100});assert(full.ok&&full.complete);assert.equal(full.matched,65);assert.equal(full.options.filter(x=>x.id.startsWith('player-job:'+i+':')).length,5);
 f.omit(i);const partial=await f.search({limit:100});assert.equal(partial.complete,false);assert.equal(partial.highestWage,null);assert.equal(partial.matched,60);assert.equal(f.receipts().length,0);assert.equal(f.balance(),100);
});

test('actual original player suspended status blocks candidates and original apply; unknown open flag cannot fabricate highest',async t=>{
 const f=await playerJobsFixture(t);f.edit(s=>{s.people[f.person.id].suspended=true});let r=await f.search({limit:100});assert.equal(r.highestWage,null);assert.equal(r.options.find(o=>o.id===highId).reason,'original-player-current-status-blocked');
 const denied=await f.request(f.person,f.app(7,1,'isolated-suspended-original-denied'));assert.notEqual(denied.status,200);assert.equal(f.receipts().length,0);
 f.edit(s=>{s.people[f.person.id].suspended=false;delete s.firms[7].hiring});r=await f.search({limit:100});assert.equal(r.highestWage,null);assert.equal(r.options.find(o=>o.id===highId).availability,'unknown');
});

test('review-only original player recruitment cannot fall through a generic shared confirmation callback',async t=>{
 const f=await playerJobsFixture(t);let calls=0;const c=createChoiceInteraction({storageKey:'isolated-player-job-generic-writer-ignore',initialQueries:{jobs:originalPlayerJobsQuery},api:{readScope:async()=>f.scope(),searchOptions:q=>f.reader.search(q,C),validateSelection:q=>f.reader.validateSelection(q,C),confirmSelection:async()=>{calls++;return {status:'owner-confirmed',receipt:'ignore'}}}});c.setDomain('jobs');await c.search();c.select(lowId);await c.validate();assert.equal(c.getState().canConfirm,false);await c.confirm();assert.equal(calls,0);assert.equal(f.receipts().length,0);
});
