import test from 'node:test';
import assert from 'node:assert/strict';
import sample from '../evidence/life-budget.json' with {type:'json'};
import params from '../evidence/impact.json' with {type:'json'};
import {foodBudget,validateLife} from '../src/life-budget.mjs';
import {foodPrice,minimum,median} from '../src/basket.mjs';
import {shiftPay} from '../src/money.mjs';

test('all original district aggregates match the 63 calibrated city opening controls',()=>{
  const q=validateLife(sample);
  assert.equal(q.all.homes,13227834);
  for(const row of q.cities){
    const city=params.cities.find(c=>c.id===row.id);
    assert.equal(row.people,city.population);
    assert.equal(row.employedAtOpening,city.employees);
    assert.ok(row.emptyHomes<=row.drawingHomes);
  }
  assert.equal(q.daily.shifts,492896104);
  assert.equal(q.all.income,7252235454);
  assert.equal(q.all.expense,7703096162);
  assert.equal(q.cashChange,-450860708);
  assert.equal(q.all.drawn-q.all.saved,-q.cashChange);
  assert.equal(q.cities.filter(c=>c.income<c.expense).length,59);
  assert.equal(q.daily.zeroMealPersonDays,0);
  assert.equal(q.daily.missingPortions,5721499);
  assert.equal(q.daily.shortage,0);
});
test('Polish food reference has the expenditure denominator and pooled shifts are not player income',()=>{
  const {survey,daily}=sample;
  assert.equal(foodBudget(foodPrice),50577);
  assert.equal(foodBudget(foodPrice,2),101153);
  assert.equal(shiftPay(minimum,daily.shifts),survey.grossAtFloorPooled);
  assert.equal(shiftPay(median,daily.shifts),survey.grossAtMedianPooled);
  for(const q of [0,-1,null,NaN])assert.throws(()=>foodBudget(q));
  assert.throws(()=>foodBudget(foodPrice,5));
});
test('reject incomplete or overlapping coverage, mismatched units or changed expenditure',()=>{
  for(const change of [q=>q.cities.pop(),q=>q.cities[0]=q.cities[1],q=>q.daily.discount++,
    q=>q.groups.withChildren.opening--,q=>q.formal=true,q=>q.legacyUnit='cent-v2',q=>q.closingDigest='']){
    const q=structuredClone(sample);change(q);
    assert.throws(()=>validateLife(q));
  }
});
