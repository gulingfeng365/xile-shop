import test from 'node:test';
import assert from 'node:assert/strict';
import {operatingCash,payout,attributeReceipts,stageProjects} from '../src/liquidity.mjs';
import {withEngine,available} from '../src/engine.mjs';
import {calibration,sum} from '../src/calibration.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {initialize,prepareOrders,shocks} from '../src/orders.mjs';
import {monthAccounts} from '../src/accounts.mjs';

test('pre-collection, unpaid payroll, financing and profitable inventory are separate',()=>{
  const r={wage:480600,material:410000,fixed:25000,interest:5000,tax:0,revenue:850000,change:250000};
  const q=operatingCash(60000,r);
  assert.deepEqual(q,{due:920600,unfinanced:-10600,shortfall:10600,wagesBeforeReceipts:420600,costsBeforeReceipts:860600});
  const profit=r.revenue-q.due+r.change;
  assert.ok(profit>0);
  assert.equal(payout(0,100,{...q,profit,cashDue:q.due}),0);
  const collected=operatingCash(60000,{...r,revenue:900000});
  assert.equal(collected.shortfall,0);
  assert.equal(collected.wagesBeforeReceipts,420600);
  assert.throws(()=>operatingCash(0,{...r,wage:-1}));
});
test('a profitable firm keeps one full current cycle including increased payroll before a distribution',()=>{
  const r={cashDue:670000,profit:85000,shortfall:0,failed:false};
  assert.equal(payout(700000,500000,r),30000);
  assert.equal(payout(700000,720000,r),0);
  assert.equal(payout(780000,500000,r),85000);
  assert.equal(payout(780000,500000,{...r,failed:true}),0);
  assert.equal(payout(780000,500000,{...r,shortfall:1}),0);
});
test('neither a receipt nor a buyer pays twice, no payout from an unfunded order',()=>{
  const offers=[101,0,577,310],paid=[23,0,570,119];
  const receipts=[0,1,39,3,666,1,2].map(revenue=>({revenue}));
  attributeReceipts(receipts,paid,offers,offers);
  for(const r of receipts)assert.equal(sum(r.collected,n=>n),r.revenue);
  assert.deepEqual(paid.map((_,i)=>sum(receipts,r=>r.collected[i])),paid);
  assert.throws(()=>attributeReceipts(receipts,paid,offers,offers));
  const rows=[{revenue:713}];
  assert.throws(()=>attributeReceipts(rows,paid,offers,offers));
  assert.throws(()=>attributeReceipts(rows,paid,offers,paid));
  assert.ok(!rows[0].collected);
  assert.throws(()=>attributeReceipts([],paid,offers,offers));
});
test('all 1184 existing enterprises collect only funded receipts, retain payroll and clear to national amounts',
 {skip:available()?false:'requires #26'},async t=>{
  await withEngine(async({api,source,clock,initial})=>{
    const p=await calibration(source),initialised=initialize(initial(),p);
    const opts=prepareOrders(initialised.economy,shocks.baseline);
    const {state}=api.advanceNationalState(initialised,clock(0),opts);
    const {country}=monthAccounts(initialised,state,p,api);
    const {paid}=state.economy.xl5.flows;
    const rows=Object.values(state.economy.enterprises).map(e=>e.xl5.receipt);
    assert.equal(rows.length,1184);
    assert.deepEqual(paid.map((_,i)=>sum(rows,r=>r.collected[i])),paid);
    assert.equal(sum(paid,n=>n),country.sales);
    assert.ok(rows.every(r=>!r.wageTimingGap&&!r.costTimingGap&&!r.shortfall));
    assert.equal(sum(rows,r=>r.wage),country.payroll);
    t.diagnostic(JSON.stringify({paid,workers:country.employed,wages:country.payroll,profit:country.profit}));
  },adaptEngine);
});

test('project plans are cancellable, require cash before receipts and preserve the next payroll',()=>{
  const plan={opening:1300,cash:1800,minimum:1000,previous:400};
  const r={cashDue:900,profit:500,shortfall:0,failed:false};
  assert.deepEqual(stageProjects(plan,r),{previous:400,proposed:350,released:300,carry:350,cancelled:100});
  assert.deepEqual(stageProjects({...plan,opening:1000,cash:1100},r),
    {previous:400,proposed:70,released:0,carry:70,cancelled:400});
  for(const change of [{profit:-1},{shortfall:1},{failed:true},{cashDue:1801}])
    assert.deepEqual(stageProjects(plan,{...r,...change}),
      {previous:400,proposed:0,released:0,carry:0,cancelled:400});
  assert.throws(()=>stageProjects({...plan,previous:1301},r));
  assert.throws(()=>stageProjects({...plan,previous:-1},r));
});
