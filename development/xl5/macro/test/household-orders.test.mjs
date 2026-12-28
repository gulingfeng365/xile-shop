import test from 'node:test';
import assert from 'node:assert/strict';
import {available,spendingBounds} from '../src/household-orders.mjs';
import costs from '../evidence/household-cash.json' with {type:'json'};
import model from '../evidence/paid-month.json' with {type:'json'};
import orders from '../evidence/household-orders.json' with {type:'json'};

test('bills before discretionary orders, no other family or retained earnings as overdraft',()=>{
  assert.deepEqual(available(0,0,450,2),{paid:0,buffer:650,current:0,liquid:0});
  assert.deepEqual(available(300,149,450,2),{paid:449,buffer:650,current:0,liquid:0});
  assert.deepEqual(available(650,560,450,2),{paid:450,buffer:650,current:110,liquid:0});
  assert.deepEqual(available(690,560,450,2),{paid:450,buffer:650,current:110,liquid:40});
  assert.deepEqual(available(740,399,450,2),{paid:450,buffer:650,current:0,liquid:39});
  for(const bad of [-1,0.1,Infinity,2**53])assert.throws(()=>available(bad,200,450,2));
  assert.throws(()=>available(500,100,450,0));
  const data={homes:{size:[2]},receipt:{unit:'cent-v2',digest:'proof'},verify:()=>true};
  assert.throws(()=>spendingBounds(data,{},[],costs),/wrong spending source/);
});

test('two affordability bounds reconcile the 63 cities to original paid orders down to cents',()=>{
  assert.equal(orders.formal,false);assert.equal(orders.digest,costs.digest);
  assert.equal(orders.period,costs.period);assert.equal(orders.unit,costs.unit);
  assert.equal(orders.consumption,model.firms.flow.consumption);
  assert.equal(orders.undistributed,costs.retained);
  assert.equal(orders.poolClosing,model.firms.flow.closing[0]);
  assert.equal(orders.gapFromCurrentIncome,153739113860);
  assert.deepEqual(orders.scenarios.map(s=>s.allRent),[false,true]);
  for(const {allRent,cities,total:t,unfunded,residual} of orders.scenarios){
    assert.equal(unfunded,0);assert.equal(t.homes,13227834);assert.equal(t.people,25000000);
    assert.equal(orders.gapFromCurrentIncome,t.budget-t.income);
    assert.equal(t.budget,orders.consumption);assert.equal(t.closing+orders.undistributed,orders.poolClosing);
    assert.equal(t.shortHomes,allRent?10920:0);
    assert.equal(residual,t.currentUsed+t.reservesUsed);
    assert.equal(cities.length,63);assert.deepEqual(cities.map(c=>c.id),costs.cities.map(c=>c.id));
    for(const key of Object.keys(t))assert.equal(t[key],cities.reduce((n,c)=>n+c[key],0));
    for(const [i,r] of cities.entries()){
      const c=costs.cities[i];
      assert.equal(r.opening,c.opening);assert.equal(r.income,c.net+c.pensions+c.support);
      assert.equal(r.food,c.food);assert.equal(r.bills,c.essentials+(allRent?c.rent:0));
      assert.equal(r.shortAmount,c.essentialGap+(allRent?c.rentGap:0));
      assert.equal(r.billsPaid+r.shortAmount,r.bills);assert.equal(r.budget,r.billsPaid+r.currentUsed+r.reservesUsed);
      assert.equal(r.opening+r.income,r.closing+r.budget);assert.ok(r.closing>=0);
      assert.ok(r.currentUsed<=r.current&&r.reservesUsed<=r.liquid);
      assert.ok(r.drawingBills<=r.drawing&&r.drawing<=r.homes);
      assert.ok(r.shortHomes<=r.gap3&&r.gap3<=r.gap6&&r.gap6<=r.gap12&&r.gap12<=r.gap120&&r.gap120<=r.drawing);
    }
  }
  assert.doesNotMatch(JSON.stringify(orders),/"(worker|slot|account|alias|actor|holder)"\s*:/);
});
