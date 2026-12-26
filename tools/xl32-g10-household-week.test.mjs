// Alternate choices in the same private rehearsal. No browser, host, D1
// binding or external occupants are necessary for individual purchases.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHouseholdWeekTrial} from './xl32-g10-household-week-trial.mjs';

function request(q,operation){
 return {operation,requestId:crypto.randomUUID(),expectedVersion:q.version,expectedWorldMs:q.worldMs,
  expectedHouseholdRevision:q.householdRevision,expectedLifecycleRevision:q.lifecycleRevision};
}
async function steps(user,plan){
 let q=await user.read();
 for(const operation of plan.split(' ')){
  assert.ok(q.actions.includes(operation),'unavailable '+operation+' at '+q.phase);
  q=await user.act(request(q,operation));assert.ok(q.ok,q.code);
 }
 return q;
}
for(const own of [true,false])test(own?'residents can buy their own meals separately':
 'holder can carry one meal home without a gift or a second charge',async ctx=>{
 const t=await createHouseholdWeekTrial();ctx.after(t.close);
 const {resident:a,holder:b}=t,start=await t.inspect();
 const waiting=await b.read();
 assert.deepEqual(waiting.actions,[]);
 const counter=await steps(a,'depart walk');
 assert.deepEqual(counter.actions,['declinePurchase','checkout']);
 assert.equal((await b.act(request(waiting,'depart'))).code,'stale-world');
 const first=await steps(a,own?'checkout return walk consume':'declinePurchase walk');
 assert.equal(first.energy,own?100:70);
 const shop=await steps(b,'depart walk checkout');
 assert.equal(shop.meals,1);assert.equal(shop.stock,own?0:1);
 assert.deepEqual(shop.actions,own?['return']:['buyMeal','return']);
 // No browser is bound. An absent participant cannot be marked present.
 if(!own)assert.equal((await b.act(request(shop,'buyMeal'))).code,'presence-required');
 const home=await steps(b,'return walk consume');
 assert.equal(home.energy,100);assert.deepEqual(home.actions,['nextMorning']);
 assert.equal(home.foodNeeded,own?2:3);
 assert.equal(home.days.at(-1).sharedActivities,0);
 const cost=own?48:24,finish=await t.inspect();
 assert.equal(home.days.at(-1).paid.food,cost);
 assert.equal(finish.cash,start.cash+cost);
 assert.deepEqual(finish.meals,[0,0,0,0]);
 assert.deepEqual(finish.accounts,[162,100,own?76:100,100]);
 assert.deepEqual(finish.energy,[100,70,own?100:70,70]);
 await t.reopen();
 assert.equal((await a.read()).days.at(-1).paidTotal,cost);
 const next=await steps(b,'nextMorning');
 assert.equal(next.day,6);assert.equal(next.days.at(-1).paidTotal,0);
 assert.equal(next.days.at(-2).paid.food,cost);assert.deepEqual(next.actions,['apply']);
});
