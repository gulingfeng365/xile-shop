// Original isolated paid-bus owner, current frame, ticket and receipt regressions.
import test from 'node:test';import assert from 'node:assert/strict';
import {fixture,F} from './xl-choice-01-original-transit-fixture.mjs';
import {readPaidWaitingChoice,choicePaidWaitingAuthority as A} from './xl-choice-01-paid-waiting.mjs';
test('original paid bus: explicit prior quote only, original frame and surveyed nonzero route; reprice refusal and deliberate confirmation once',async t=>{
 const f=await fixture(t);const q0=f.getQuote(),before=f.totals(),offers=f.count('bus_wait_offer');
 assert.equal(await readPaidWaitingChoice({request:F.req(f.b.token),env:f.env,owner:f.currentOwner(),scope:await f.scope(),offerId:q0.offer,surveyedTable:f.table},A),null);
 await f.c.search();assert.equal(f.count('bus_wait_offer'),offers);assert.equal(f.c.getState().result.options[0].availability,'unknown');
 await f.door();await f.c.search();
 let row=f.c.getState().result.options[0];assert.equal(row.availability,'available');assert.equal(row.metrics.totalCost,2);assert(row.metrics.rideMetres>400);t.diagnostic('original surveyed single leg '+row.metrics.rideMetres+' m');
 assert.equal(row.expiresAt,null);assert.equal(row.expiresMotionMs,q0.expiresMotionMs);assert.notEqual(row.expiresMotionMs, row.updatedAt);
 f.c.select(row.id);await f.c.validate();assert(f.c.getState().canConfirm);assert.equal(f.count('bus_wait_offer'),offers);
 // Original approvals change fare before confirm; G revalidates original
 // active rate and no replacement quote or sale happens automatically.
 await f.fare(3);await f.c.confirm();assert.equal(f.attempted.length,0);assert.deepEqual(f.totals(),before);assert.equal(f.count('bus_wait_offer'),offers);
 await f.explicitQuote();await f.c.search();row=f.c.getState().result.options[0];assert.equal(row.metrics.totalCost,3);
 f.c.select(row.id);await f.c.validate();
 // Actual original owner tariff change after final confirmation read, old
 // original offer is sent without accepting the changed amount.
 f.setBeforeSubmit(()=>f.fare(4));await f.c.confirm();assert.equal(f.attempted.length,1);assert.equal(f.attempted[0].result.ok,false);assert.deepEqual(f.totals(),before);
 await f.explicitQuote();await f.c.search();row=f.c.getState().result.options[0];assert.equal(row.metrics.totalCost,4);f.c.select(row.id);await f.c.validate();
 // Normal same-role clock progression within the original read frame:
 // no frozen game clock demanded from player; same offer still exact,
 // independently verified current frame/role and original confirm.
 f.time(f.base+2080);await f.c.confirm();
 assert(f.c.getState().confirmed,JSON.stringify(f.c.getState()));assert.equal(f.attempted.length,2);assert.equal(f.attempted[1].result.amount,4);
 assert.deepEqual(f.totals(),[96,4,1,1,2,1]);
 const receipt=f.sql.prepare('SELECT * FROM bus_ticket').get(),ride=f.sql.prepare('SELECT * FROM world63_confirmed_bus_rides').get();
 assert.equal(receipt.lease,ride.lease_id);assert.equal(receipt.vehicle,ride.vehicle_id);assert.equal(receipt.amount,4);
 assert.deepEqual(f.sql.prepare('SELECT command,delta FROM society_receipts WHERE delta<>0 ORDER BY delta').all().map(r=>[r.command,r.delta]),[['bus-fare',-4],['bus-revenue',4]]);
 f.recreate();const replay=await f.ticket(f.newToken,f.attempted[1].body);assert(replay.ok&&replay.replay);assert.equal(replay.leaseId,receipt.lease);assert.deepEqual(f.totals(),[96,4,1,1,2,1]);
});
test('actual original expired quote and lost boarding frame fail after final read, no ticket/seat/debit',async t=>{
 const f=await fixture(t);await f.door();await f.c.search();const row=f.c.getState().result.options[0];assert.equal(row.availability,'available');f.c.select(row.id);await f.c.validate();const before=f.totals();
 f.setBeforeSubmit(()=>f.time(f.base+33000));await f.c.confirm();
 assert.equal(f.attempted.length,1);assert.equal(f.attempted[0].result.ok,false);assert.deepEqual(f.totals(),before);
 await f.c.search();assert.equal(f.c.getState().result.options.length,0);assert.equal(f.c.getState().canConfirm,false);
});
test('original last-seat gate changes to full synthetic external occupancy after final read; no alternative automatic fare',async t=>{
 const f=await fixture(t);await f.door();await f.c.search();const row=f.c.getState().result.options[0];assert.equal(row.availability,'available');f.c.select(row.id);await f.c.validate();const before=f.totals();
 f.setBeforeSubmit(async()=>{
  f.occupyAll();f.time(f.base+2080);await f.ownerHandle({op:'advance'});f.time(f.base+2120);await f.ownerHandle({op:'advance'});
 });
 await f.c.confirm();assert.equal(f.attempted.length,1);assert.equal(f.attempted[0].result.ok,false);assert.deepEqual(f.totals(),before);
 await f.c.search();const next=f.c.getState().result.options[0];assert(next?.availability!=='available');assert.equal(f.c.getState().canConfirm,false);
});
