// Original isolated native housing owner and receipt regressions.
import test from 'node:test';import assert from 'node:assert/strict';
import {fixture,id} from './xl-choice-01-original-housing-fixture.mjs';
import {homeTerm} from '../society/home-market.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {projectNativeHousing,choiceNativeHousingAuthority as H} from './xl-choice-01-native-housing.mjs';
test('original native rent: changed demand quote after final read denies old amount, alternate chosen once with original lease and bank receipt',async t=>{
 const f=await fixture(t);await f.c.search();const r=f.c.getState().result;assert.equal(r.matched,30);assert.equal(r.lowestTotalCost,54);assert(r.options.every(o=>o.availability==='available'));assert(!JSON.stringify(r).includes('homeTitle'));
 f.c.select(id(0,'rent'));await f.c.validate();assert(f.c.getState().canConfirm);const old=f.c.getState().selected.metrics.totalCost;
 // Three new original city leases raise original homeQuote by 2; no fake price edit.
 f.beforeSubmit(async()=>{for(let i=0;i<3;i++)await f.rentOrBuy(f.rivals[i],i+1)});
 await f.c.confirm();assert.equal(f.attempted.length,1);assert.match(f.attempted[0].message,/报价已变化/);assert.equal(f.balance(f.user),100000);assert.equal(f.debits(f.user).length,0);
 await f.c.search();assert.equal(f.c.getState().result.options.find(o=>o.id===id(0,'rent')).metrics.totalCost,old+2);
 f.c.configure({mode:'self'});await f.c.search();f.c.select(id(4,'rent'));await f.c.validate();assert(f.c.getState().canConfirm);
 const selected=f.c.getState().selected.metrics.totalCost,before=await f.state();await f.c.confirm();assert(f.c.getState().confirmed);
 const after=await f.state(),p=after.state.people[f.user.id];assert.equal(p.lease.unit,4);assert.equal(p.lease.until,after.state.tick+homeTerm);assert.equal(p.homeTitle,undefined);
 assert.equal(after.state.firms[9].cash,before.state.firms[9].cash+selected);assert.equal(f.balance(f.user),100000-selected);assert.equal(f.debits(f.user).length,1);
 assert.equal((await f.visit(f.user,f.attempted[1].body)).replay,true);assert.equal(f.balance(f.user),100000-selected);assert.equal(f.debits(f.user).length,1);
});
test('original purchase: race from rival tenancy blocks target, self-selected different title settles exactly once and later cannot overwrite',async t=>{
 const f=await fixture(t);f.c.configure({query:'fixture-buy'});await f.c.search();
 f.c.select(id(0,'buy'));await f.c.validate();f.beforeSubmit(()=>f.rentOrBuy(f.rivals[0],0));await f.c.confirm();
 assert.equal(f.attempted.length,1);assert.match(f.attempted[0].message,/已售出或租用/);assert.equal(f.debits(f.user).length,0);assert.equal(f.balance(f.user),100000);
 await f.c.search();const offer=f.c.getState().result.options.find(o=>o.id===id(1,'buy'));assert(offer);assert(!f.c.getState().result.options.some(o=>o.id===id(0,'buy')));
 f.c.select(offer.id);await f.c.validate();await f.c.confirm();assert(f.c.getState().confirmed);
 const after=await f.state(),p=after.state.people[f.user.id];assert.equal(p.homeTitle.unit,1);assert.equal(p.lease,undefined);assert.equal(p.homeRevision,p.homeTitle.serial);
 assert.equal(after.state.people[f.rivals[0].id].lease.unit,0);assert.equal(f.balance(f.user),100000-offer.metrics.totalCost);
 assert.equal((await f.visit(f.user,f.attempted[1].body)).replay,true);assert.equal(f.debits(f.user).length,1);
 await f.c.search();assert.equal(f.c.getState().result.matched,0);assert.equal(f.c.getState().selected,null);
 assert.deepEqual((await f.state()).state.people[f.user.id].homeTitle,p.homeTitle);
});
test('current role obtains a native lease outside selection, original stale revision cannot overwrite it or auto-renew at explicit expiry',async t=>{
 const f=await fixture(t);await f.c.search();f.c.select(id(0,'rent'));await f.c.validate();
 // Same disposable actor obtains a different original lease after UI final check.
 f.beforeSubmit(()=>f.rentOrBuy(f.user,2));await f.c.confirm();assert.equal(f.c.getState().confirmed,false);assert.match(f.attempted[0].message,/房产状态已变化/);
 const before=await f.state(),lease=before.state.people[f.user.id].lease,rev=before.state.people[f.user.id].homeRevision,cash=f.balance(f.user);
 assert.equal(lease.unit,2);assert.equal(f.debits(f.user).length,1);
 await f.c.search();assert.equal(f.c.getState().result.matched,0);
 // Advance the isolated original game clock, not a real elapsed 7-day run.
 await f.advance((lease.until-1)*shiftMs);
 let active=await f.state();assert.equal(active.state.tick,lease.until-1);assert.equal(active.state.people[f.user.id].lease.until,lease.until);
 await f.c.search();assert.equal(f.c.getState().result.matched,0);
 await f.advance(lease.until*shiftMs);
 const expired=await f.state();assert.equal(expired.state.tick,lease.until);assert.equal(expired.state.people[f.user.id].homeRevision,rev);
 assert.equal(f.debits(f.user).length,1);assert.equal(f.balance(f.user),cash);
 await f.c.search();assert.equal(f.c.getState().selected,null);assert.equal(f.c.getState().canConfirm,false);assert.equal(f.attempted.length,1);
 // Expired lease does not create automatic replacement or title, even if
 // the vendor closed during genuine accelerated economic simulation.
 assert.equal(expired.state.people[f.user.id].homeTitle,undefined);
});
test('separate legal rights proof cannot be inferred from original native market quotes',async t=>{
 const f=await fixture(t),x=await f.options('fixture-rent');
 const q={scope:x.scope,state:x.r.state,owner:x.owner,verifiedRights:{...x.rights,verifiedAvailableUnits:[],complete:false},city:0,operation:'rent',expiresAt:x.scope.worldMs+1000};
 const projected=projectNativeHousing(q,H);assert(projected.ok);assert.equal(projected.complete,false);assert(projected.options.every(o=>o.availability==='unknown'));
 assert.equal(projectNativeHousing({...q,owner:{...x.owner,actorId:'wrong'}},H).ok,false);
 assert.equal(projectNativeHousing(q,Symbol()).ok,false);
});
