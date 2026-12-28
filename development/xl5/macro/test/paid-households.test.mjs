import test from 'node:test';
import assert from 'node:assert/strict';
import {distribution,exposure} from '../src/paid-households.mjs';
import {distributionStats} from '../../../society/world63-c38-income-distribution.mjs';
import prices from '../evidence/impact.json' with {type:'json'};

const amounts={wages:1200000,deductions:240000,returns:132000,householdSurplus:104001,
  disposable:1196001,opening:[432176]};
const sample={cities:prices.cities.slice(0,2).map(c=>c.id),homes:{
  city:[0,1,0,1],size:[2,1,1,3],kids:[1,0,0,1],young:[1,0,0,0],older:[0,1,0,0],
  working:[1,0,0,2],gross:[480600,0,0,719400],cashWeight:[88,33,19,102]
}};
test('weighted Lorenz, median, low/high fifths and relative poverty use the C38 denominator',()=>{
  const hist=[{people:3,income:465.2},{people:2,income:375.8},{people:6,income:1145.6},{people:2,income:2076.2}];
  const original=distributionStats(hist);
  const q=distribution(Float64Array.from(hist.flatMap(r=>Array(r.people).fill(r.income))));
  for(const k of ['gini','s80s20','mean','median','people'])assert.ok(Math.abs(q[k]-original[k])<1e-11);
  assert.equal(q.below60Share,original.poverty);
  assert.equal(distribution(new Float64Array(2)).gini,null);
  assert.throws(()=>distribution(new Float64Array([-1])));
});
test('no phantom transfer, no spend from starting reserves counted as monthly income',()=>{
  const full=exposure(sample,amounts,prices.cities);
  const absent=exposure(sample,amounts,prices.cities,{withSurplus:false});
  assert.equal(full.all.people,7);
  assert.equal(full.all.adults,5);assert.equal(full.all.children,2);
  assert.equal(full.all.gross,amounts.wages);
  assert.equal(full.groups.retiredOnly.pension,amounts.returns);
  assert.equal(full.all.support,0);
  assert.equal(full.all.income,amounts.disposable);
  assert.equal(full.all.opening,amounts.opening[0]);assert.ok(full.minOpening>0);
  assert.equal(absent.all.noIncome,1);
  assert.equal(absent.retained,amounts.householdSurplus);
  assert.equal(absent.all.income+absent.retained,amounts.disposable);
  const blank=exposure(sample,{...amounts,opening:[0]},prices.cities);
  assert.equal(blank.all.income,full.all.income);
  assert.equal(blank.all.noAdultOpening,4);
  assert.equal(blank.all.drawingForRent,0);
  assert.ok(full.all.foodShort<=full.all.fixedShort&&full.all.fixedShort<=full.all.rentShort);
});
test('capped grants use only the funded envelope and leave unneeded amounts unassigned',()=>{
  const s=structuredClone(sample);s.homes.older.fill(0);
  const q=exposure(s,amounts,prices.cities);
  assert.equal(q.all.support,amounts.returns);assert.equal(q.all.pension,0);
  s.homes.gross=s.homes.gross.map(()=>3000000);
  const f={...amounts,wages:12000000,disposable:11996001};
  const rich=exposure(s,f,prices.cities);
  assert.equal(rich.all.support,0);assert.equal(rich.retained,amounts.returns);
  for(const key of ['wages','returns','deductions','disposable','householdSurplus'])
    assert.throws(()=>exposure(sample,{...amounts,[key]:amounts[key]+1},prices.cities));
});
