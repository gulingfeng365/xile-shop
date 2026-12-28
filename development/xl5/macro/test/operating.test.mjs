import {test} from 'node:test';
import assert from 'node:assert/strict';
import open from '../evidence/industry-start.json' with {type:'json'};
import preTax from '../evidence/industry-continuing.json' with {type:'json'};
import net from '../evidence/industry-operating.json' with {type:'json'};
import {withEngine,available} from '../src/engine.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {annualPlan,industryView} from '../fixtures/industry.mjs';
import {forecast} from '../fixtures/earnings.mjs';
import {businessFunding,initialize,positions,cashOrder} from '../src/orders.mjs';

test('reclassifying the existing purchasing pools preserves the opening total and reduces the early order shock',()=>{
  assert.deepEqual(net.start,preTax.start);assert.deepEqual(net.inputs,open.inputs);
  const [a,b]=net.trial.months,[x,y]=preTax.trial.months;
  assert.equal(x.sources.cash,a.sources.cash);
  assert.deepEqual(a.sources.opening.map((q,i)=>q-x.sources.opening[i]),
    [0,0,a.estimatedTaxBudget,-a.estimatedTaxBudget]);
  assert.ok(a.estimatedTaxBudget>0&&a.estimatedTaxBudget!==a.paidCorporateTax);
  assert.ok(1-b.capital/a.capital<.02&&1-y.capital/x.capital>.15);
  let opening=a.sources.opening;
  for(const [i,r] of net.trial.months.entries()){
    const paid=[r.paid,r.sectors.reduce((n,s)=>n+s.revenue,0)-r.public-r.paid-r.capital,r.public,r.capital];
    for(let j=0;j<4;j++){
      if(i)assert.equal(r.ordersBySource[j],cashOrder(opening[j],net.trial.months[i-1].inflowBySource[j],j));
      assert.ok(paid[j]<=r.ordersBySource[j]&&r.ordersBySource[j]<=opening[j]);
      assert.equal(r.balances[j],opening[j]-paid[j]+r.inflowBySource[j]);
    }
    assert.equal(r.inflowBySource[2],r.paidCorporateTax+r.payroll-r.income);
    assert.equal(r.nominal,r.paid+r.public+r.capital+r.stockChange);
    assert.equal(r.gap+r.preSalesWageGap+r.exits+r.lossMaking,0);
    opening=r.balances;
  }
});
test('the enterprise schedule and reserves are unchanged and setup cannot be repeated',
 {skip:available()?false:'requires #26'},async()=>{
  await withEngine(async ctx=>{
    const {p}=await annualPlan(ctx.source),eco=initialize(ctx.initial(),p).economy;
    const start=positions(eco),policy=structuredClone(eco.policy);
    const before=Object.values(eco.enterprises).map(({cash,debt,taxRate})=>[cash,debt,taxRate]);
    businessFunding(eco,'operating');
    assert.deepEqual(eco.policy,policy);assert.equal(positions(eco),start);
    assert.deepEqual(Object.values(eco.enterprises).map(({cash,debt,taxRate})=>[cash,debt,taxRate]),before);
    assert.throws(()=>businessFunding(eco,'operating'),/funding policy/);
    const q=forecast(ctx,p,'operating',3,'baseline',industryView);
    assert.deepEqual(q.months,net.trial.months.slice(0,3));
  },adaptEngine);
});
