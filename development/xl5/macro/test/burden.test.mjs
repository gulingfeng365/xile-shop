import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {available} from '../src/engine.mjs';
import {buildImpact} from '../src/impact-report.mjs';
import {allocate} from '../src/calibration.mjs';
import {denominationImpacts} from '../src/burden.mjs';
const result=JSON.parse(readFileSync(new URL('../evidence/impact.json',import.meta.url)));
test('five balance sheet cases preserve assets, purchasing power, rent and debt service ratios',()=>{
  assert.deepEqual(denominationImpacts(),result.denominations);
  for(const {before,after} of result.denominations)for(const {factor,net,liquid,...values} of after){
    assert.equal(net,before.net*factor*100);assert.equal(liquid,before.liquid*factor*100);
    for(const k of ['rentShare','repaymentShare','liquidFoodBaskets','monthlyFoodBaskets'])
      assert.equal(values[k],before[k]);
  }
});
test('63 city files, 12 state capitals and the existing job total agree with the full income projection',()=>{
  assert.deepEqual(allocate(5,[1,1,1]),[2,1,2]);
  const {cities,wage,fixedQuantity,householdEquivalenceOpening:q}=result;
  assert.equal(cities.length,63);
  assert.equal(cities.filter(c=>c.tier!=='local').length,12);
  assert.equal(new Set(cities.map(c=>c.id)).size,63);
  assert.equal(cities.reduce((n,c)=>n+c.employees,0),11791445);
  assert.equal(cities.reduce((n,c)=>n+c.population,0),25000000);
  assert.equal(wage.median,757476);assert.equal(wage.minimum,480600);
  assert.equal(q.median,528);assert.ok(Math.abs(q.gini-.249)<.002&&Math.abs(q.s80s20-3.63)<.025);
  assert.ok(fixedQuantity.nationalRatio>=.9&&fixedQuantity.nationalRatio<=1.1);
  assert.ok(cities.some(c=>c.burden.low.remaining<0),'retain actual affordability exceptions');
  for(const c of cities){
    assert.equal(Object.keys(c.burden).length,5);
    assert.equal(c.burden.parents.children,1);
    for(const p of Object.values(c.burden))assert.equal(p.remaining+p.essentials,p.net);
    assert.ok(c.grossRentYield>0&&c.homePriceToGrossYears>0);
    assert.equal(c.deviating.length,+(Math.abs(c.quotes.rent/206739-1)>.25));
  }
});
test('R849 home quotes use a seven-day term and payroll uses a four-hour shift',async()=>{
  process.env.CITY_NATIONAL='1';
  const {homeQuote,homeTerm}=await import('../../../society/home-market.mjs');
  const {industries,shiftMs}=await import('../../../../site/city2d-jobs.js');
  assert.equal(homeTerm*shiftMs,7*86400000);
  assert.equal(homeQuote(0,new Map()).rent*100,result.comparison.legacySevenDay);
  assert.equal(shiftMs,14400000);
  assert.equal(industries[0].jobs[2].pay*100,result.comparison.oldMedianGradeShift);
});
test('no handcrafted city totals', {skip:available()?false:'fetch pinned #26'},async()=>{
  assert.deepEqual(await buildImpact(),result);
});
