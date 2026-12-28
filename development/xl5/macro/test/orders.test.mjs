import test from 'node:test';
import assert from 'node:assert/strict';
import {withEngine,available} from '../src/engine.mjs';
import {adaptEngine,replaceExact} from '../src/overlay.mjs';
import {calibration,sectorKeys} from '../src/calibration.mjs';
import {minor,stockQuote,recordCosts,orderPlan} from '../src/firm-inputs.mjs';
import {initialize,positions,prepareOrders,shocks} from '../src/orders.mjs';

const pinned={skip:available()?false:'fetch #26 for national engine tests'};
const supplier=()=>({industry:'manufacturing',price:20,employees:1,cash:120,debt:0,fixedAssets:0,
  capacity:25,inventory:10,negativePeriods:0,xl5:{salaries:[1000,1000,1000,1000,1000],
    input:500,price:2000,baseInput:500,stockValue:5000,targetStock:0}});
test('consuming previous stock earns revenue but contributes no new output',()=>{
  const e=supplier();
  const q=stockQuote(e,0,8);recordCosts(e,0,.18);
  assert.equal(q.wage,1000);
  assert.equal(q.revenue,16000);
  assert.equal(q.grossOutput-q.material,0);
  assert.equal(q.change,-4000);
  assert.equal(q.profit,9020); // 16000 - 4000 - 1000, less 18%
  assert.equal(q.closing,2);
  e.inventory=q.closing;
  const next=stockQuote(e,3,5);
  assert.equal(next.grossOutput-next.material,4500);
  assert.equal(next.closingValue,0);
  assert.throws(()=>stockQuote(e,0,3));
});
test('hiring uses price once, existing stock, a loss signal and a finite ceiling',()=>{
  const e=supplier();
  assert.equal(orderPlan(e,400),10);
  assert.equal(orderPlan(e,2000),25);
  e.negativePeriods=4;assert.equal(orderPlan(e,400),9);
  assert.throws(()=>replaceExact('aa','a','c'),/anchor/);
  assert.throws(()=>replaceExact('a','b','c'),/anchor/);
});
test('pinned national firms: verify all first-month stocks, exact paid payroll, cash, tax and credit',pinned,async()=>{
  await withEngine(async({api,source,clock,initial})=>{
    for(const label of ['joint','physical']){
      const p=await calibration(source,label);
      const state=initialize(initial(),p);
      const opts=prepareOrders(state.economy,shocks.baseline);
      assert.throws(()=>prepareOrders(state.economy,shocks.baseline));
      const {state:next,periods}=api.advanceNationalState(state,clock(0),opts);
      const e=next.economy,q=e.xl5,f=q.flows;
      assert.equal(periods.length,1);
      assert.equal(q.openingNet,positions(e));
      assert.ok(f.profits>0);
      assert.equal(f.valueAdded,f.expenditure);
      assert.equal(f.valueAdded,f.real);
      assert.equal(f.exits,0);assert.equal(e.indicators.employment,11791445);
      const seen=new Set();
      for(const firm of Object.values(e.enterprises)){
        const r=firm.xl5.receipt;
        seen.add(firm.industry);
        assert.ok(r.limit>=r.output&&r.output<=firm.capacity);
        assert.equal(r.opening+r.output,r.closing+r.sales+r.loss);
        assert.equal(r.profit,r.revenue+r.change-r.material-r.wage-r.interest-r.fixed-r.tax);
        assert.ok(r.profit>0,'fully staffed reference operation pays its costs');
      }
      assert.equal(seen.size,sectorKeys.length);
      const replay=api.advanceNationalState(next,clock(0),opts);
      assert.equal(replay.periods.length,0);
      assert.deepEqual(replay.state.economy.xl5,q);
      const changing=prepareOrders(e,{...shocks.demand,start:2});
      assert.ok(changing.xl5HouseholdOrders<q.inflows[0]/100);
      const later=api.advanceNationalState(next,clock(1),changing).state.economy;
      assert.ok(later.xl5.flows.consumption<f.consumption);
      assert.equal(later.xl5.openingNet,positions(later));
    }
  },adaptEngine);
});

test('large cumulative receipts recover whole cents exactly without accepting half cents',()=>{
  assert.equal(minor(1100820511903.84),110082051190384);
  assert.equal(minor(-1100820511903.84),-110082051190384);
  for(const v of [1.00001,1.005,2**45,NaN,Infinity])assert.throws(()=>minor(v));
});
