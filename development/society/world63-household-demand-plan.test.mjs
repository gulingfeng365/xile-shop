import assert from 'node:assert/strict';
import test from 'node:test';
import {planHouseholdBaskets,categories} from './world63-household-demand-plan.mjs';
const wallet=(available,paidIncome=0,protectedAmount=0,limit=available)=>({
 currency:'联邦币',available,paidIncome,protected:protectedAmount,limit
});
const offer=(key,category,price,stock,open=true)=>({key,category,price,stock,open,currency:'联邦币'});
const basket=(key,available,needs,inc=0,count=1)=>({key,count,needs,wallet:wallet(available,inc)});
const project=(claims,...offers)=>planHouseholdBaskets({claims,offers});

test('essential goods first, single shared supply, no pooled change, prices and income affect realised demand',()=>{
 const claims=[basket('A',70,{food:2,leisure:1},40),basket('B',19,{food:2,leisure:1},10)];
 const meal=offer('meal','food',18,2),second=offer('second','food',22,5),show=offer('show','leisure',9,2);
 const inputs=structuredClone({claims,offers:[meal,second,show]});
 const q=project(claims,meal,second,show);
 assert.equal(q.baskets[0].key,'B');
 assert.deepEqual(q.baskets[0].orders,[{category:'food',offer:'meal',price:18,units:1,cost:18}]);
 assert.equal(q.totals.leisure.deferred,1);assert.equal(q.totals.food.budgetGap,1);
 assert.equal(q.baskets[1].spend,49);assert.equal(q.spend,67);
 assert.deepEqual(q,project([...claims].reverse(),show,second,meal));
 assert.deepEqual({claims,offers:[meal,second,show]},inputs);
 const reduced=project([basket('A',70,{food:2,leisure:1},20)],meal,show);
 assert.equal(reduced.totals.leisure.budgetGap,1);
 const gone=project([basket('A',70,{food:2,leisure:1},40)],{...meal,stock:0},show);
 assert.equal(gone.totals.food.stockGap,2);assert.equal(gone.totals.leisure.deferred,1);assert.equal(gone.spend,0);
 const dear=project([basket('A',70,{food:2,leisure:1},40)],{...meal,price:36},show);
 assert.equal(dear.totals.food.budgetGap,1);assert.equal(dear.spend,36);
});

test('an unknown supply, verified zero and an unaffordable price have different feedback',()=>{
 const needs=Object.fromEntries(categories.map(k=>[k,1]));
 const q=project([{key:'one',count:1,wallet:wallet(100,200,81),needs}],
  offer('bill','housing',10,1),offer('meal','food',9,1),offer('none','medical',3,7,false),
  offer('trip','transport',2,1),offer('school','education',0,1),offer('cinema','leisure',2,1));
 assert.equal(q.spend,19);assert.equal(q.totals.medical.stockGap,1);assert.equal(q.totals.transport.budgetGap,1);
 assert.equal(q.totals.education.allocated,1);assert.equal(q.totals.leisure.deferred,1);
 assert.equal(q.supply.find(x=>x.key==='none').remaining,7);
 assert.equal(project([basket('one',98,{food:1})]).totals.food.unverified,1);
 assert.equal(project([{key:'one',count:2,wallet:null,needs:{food:1}}],offer('meal','food',0,1)).totals.food.unverified,2);
 assert.equal(project([basket('one',0,{food:1},200)],offer('meal','food',9,1)).spend,0);
});

test('equal-wallet groups split at scarce inventory and carry exact individual affordability',()=>{
 const group=basket('group',16,{food:2,medical:1},40,2);
 const q=project([group],offer('meal','food',7,3),offer('visit','medical',6,2));
 assert.equal(q.totals.food.stockGap,1);
 assert.equal(q.totals.medical.allocated,1);assert.equal(q.totals.medical.budgetGap,1);
 assert.equal(q.spend,27);
 const fun=project([basket('x',40,{leisure:2},20,10)],offer('a','leisure',3,10),offer('b','leisure',3,10));
 assert.equal(fun.spend,30);assert.equal(fun.totals.leisure.budgetGap,10);
 const nation=project([basket('group',17,{food:2},10,25000000)],offer('meal','food',9,50000000));
 assert.equal(nation.baskets.length,1);assert.equal(nation.totals.food.allocated,25000000);
 assert.equal(nation.spend,225000000);
});

test('bad units, cross-currency data, negative prices, duplicate claims and unsafe arithmetic fail closed',()=>{
 const c=basket('x',12,{food:1}),q=offer('shop','food',6,2);
 for(const changes of [{currency:'CNY'},{price:-5},{stock:1.5},{stock:NaN},{category:'authority'}])
  assert.throws(()=>project([c],{...q,...changes}),RangeError);
 for(const changes of [{count:0},{needs:{food:-3}},{needs:{food:129}},{needs:{x:2}},
  {wallet:{...wallet(12),protected:-1}},{count:5,wallet:wallet(Number.MAX_SAFE_INTEGER)}])
  assert.throws(()=>project([{...c,...changes}],q),RangeError);
 assert.throws(()=>project([c,c],q),RangeError);
 assert.throws(()=>project([c],q,q),RangeError);
});

test('purpose ceilings are shared across offers but never transferred across needs',()=>{
 const row=basket('a',80,{food:2,medical:1},40);
 row.wallet.limits={food:18,medical:12};
 const offers=[offer('first','food',17,1),offer('second','food',18,5),offer('care','medical',12,1)];
 const q=project([row],...offers);
 assert.equal(q.spend,29);assert.equal(q.totals.food.budgetGap,1);assert.equal(q.totals.medical.allocated,1);
 delete row.wallet.limits.medical;
 assert.equal(project([row],...offers).totals.medical.budgetGap,1);
 row.wallet.limits.medical=-1;assert.throws(()=>project([row],...offers));
});
