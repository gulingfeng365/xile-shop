import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,A,B,approach} from './xl-choice-01-original-counter-fixture.mjs';
test('original Worker: changed price during final handoff denies debit; user deliberately changes shop, buys once, replay retains receipt',async t=>{
 const f=await fixture(t);console.log('mapped external approach only',approach);
 await f.c.search();const first=f.c.getState().result;
 assert.equal(first.matched,2);assert.equal(first.lowestTotalCost,18);assert(first.options.every(o=>o.availability==='available'));
 assert.equal(first.options.find(o=>o.id===B).metrics.metres,approach.routeMetres);
 assert.equal(f.debits().length,0);
 f.c.select(A);await f.c.validate();assert(f.c.getState().canConfirm);
 // Owner changes price AFTER the choice controller's final fresh read.
 f.setBeforeSubmit(()=>f.changePrice(A,25));await f.c.confirm();
 assert.equal(f.c.getState().confirmed,false);assert.equal(f.debits().length,0);assert.equal(f.balance(f.buyer),100);
 assert.equal(f.attempted.length,1);assert.equal(f.attempted[0].price,18);assert.equal(f.attempted[0].id,A);
 const after=await f.read(f.buyer);assert.equal(after.enterprises[A].price,25);assert.equal(after.enterprises[A].stock,6);
 // No formal movement: place the disposable test actor at the original B counter,
 // as #1084 did. The actual purchase guard still rejects street/vehicle.
 f.move(B);await f.c.search();f.c.configure({mode:'self'});await f.c.search();
 f.c.select(B);await f.c.validate();assert(f.c.getState().canConfirm);
 const before=await f.read(f.buyer);
 await f.c.confirm();assert(f.c.getState().confirmed);assert.equal(f.attempted.length,2);
 const bought=await f.read(f.buyer),receipt=f.debits();assert.equal(bought.account.deposit,82);assert.equal(bought.me.energy-before.me.energy,12);assert.equal(bought.enterprises[B].stock,5);
 assert.equal(bought.enterprises[A].stock,6);assert.equal(receipt.length,1);assert.equal(receipt[0].delta,-18);
 const replay=await f.read(f.buyer,f.attempted[1]);assert.equal(replay.replay,true);assert.equal(replay.enterprises[B].stock,5);assert.equal(f.debits().length,1);assert.equal(f.balance(f.buyer),82);
 assert.equal((await f.http(f.buyer,{...f.attempted[1],price:17})).status,409);
});
test('original Worker: expired quote before final confirm, last-stock competitor wins, no automatic alternate purchase',async t=>{
 const f=await fixture(t);
 await f.c.search();f.c.select(A);await f.c.validate();assert(f.c.getState().canConfirm);
 await f.changePrice(A,19);await f.c.confirm();assert.equal(f.attempted.length,0);assert.equal(f.balance(f.buyer),100);
 f.move(B);
 for(let i=0;i<5;i++)await f.fillCompetitor(f.competitors[i],B,i);
 await f.c.search();f.c.select(B);await f.c.validate();assert(f.c.getState().canConfirm);
 // Last stock vanishes between the controller's final read and original POST.
 f.setBeforeSubmit(()=>f.fillCompetitor(f.competitors[5],B,5));await f.c.confirm();
 assert.equal(f.attempted.length,1);assert.equal(f.debits().length,0);assert.equal(f.balance(f.buyer),100);
 const exhausted=await f.read(f.buyer);assert.equal(exhausted.enterprises[B].stock,0);assert.equal(exhausted.enterprises[A].stock,6);
 // A new deliberate selection at the other exact lawful counter. Street and
 // vehicle positions are not accepted even with the current quote.
 f.move(A);await f.c.search();f.c.select(A);await f.c.validate();assert(f.c.getState().canConfirm);
 const quote=f.c.getState().selected.metrics.totalCost;
 f.stand(f.buyer,A,'street');assert.equal((await f.http(f.buyer,f.command(A,'buy','choice-street-deny',quote))).status,409);
 f.stand(f.buyer,A,A+':1',1);assert.equal((await f.http(f.buyer,f.command(A,'buy','choice-vehicle-deny',quote))).status,409);
 f.stand(f.buyer,A);await f.c.confirm();assert(f.c.getState().confirmed);
 assert.equal(f.debits().length,1);assert.equal(f.debits()[0].delta,-19);assert.equal(f.balance(f.buyer),81);
 const bought=await f.read(f.buyer);assert.equal(bought.enterprises[A].stock,5);assert.equal(bought.enterprises[B].stock,0);
 const replay=await f.read(f.buyer,f.attempted[1]);assert.equal(replay.replay,true);assert.equal(f.debits().length,1);
});
test('original SQLite receipt committed but owner reply lost: UI locks, explicit same original request returns one receipt',async t=>{
 const f=await fixture(t),original=f.api.confirmSelection;
 f.api.confirmSelection=async q=>{const result=await original(q);assert.equal(result.status,'owner-confirmed');throw Error('test-only original response lost after committed receipt')};
 f.move(B);await f.c.search();f.c.select(B);await f.c.validate();assert(f.c.getState().canConfirm);
 await f.c.confirm();assert(f.c.getState().uncertainOutcome);assert.equal(f.balance(f.buyer),82);assert.equal(f.debits().length,1);
 await f.c.confirm();await f.c.search();assert.equal(f.attempted.length,1);
 const replay=await f.read(f.buyer,f.attempted[0]);assert.equal(replay.replay,true);assert.equal(replay.enterprises[B].stock,5);assert.equal(f.debits().length,1);assert.equal(f.balance(f.buyer),82);
});
