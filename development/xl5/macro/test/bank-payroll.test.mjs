import test from 'node:test';
import assert from 'node:assert/strict';
import estimate from '../evidence/bank-payroll.json' with {type:'json'};
import market from '../evidence/bank-market.json' with {type:'json'};
import bank from '../evidence/payroll-posted.json' with {type:'json'};
import {comparisonFixture} from '../fixtures/page.mjs';

test('374 synthetic attributions sum to the already settled 296 district receipts, never add deposits',()=>{
  const {total,cities,banks,tiers}=estimate;
  assert.equal(estimate.offices,market.officeDigest);assert.equal(estimate.attendance,bank.digest);
  assert.equal(estimate.formal,false);
  assert.equal(banks.length,374);assert.equal(cities.length,63);assert.equal(tiers.length,4);
  assert.equal(total.workers,bank.total.paid);assert.equal(total.adults,bank.total.adults);
  assert.equal(total.net,bank.total.net);assert.equal(total.afterPay,bank.total.closing);
  assert.equal(total.netGrossFlow,0);assert.equal(total.firms,bank.total.employers);
  const sum=(rows,k)=>rows.reduce((s,r)=>s+r[k],0);
  function split(q,rows){
    for(const k of Object.keys(total))assert.equal(sum(rows,k),q[k]);
    for(const row of rows){
      assert.ok(row.gross===row.net+row.charges&&row.workers<=row.adults);
      assert.equal(row.afterPay,row.opening+row.net);
      assert.equal(row.netGrossFlow,row.gross-row.firmGross);
    }
  }
  split(total,cities);split(total,banks);split(total,tiers);
  const fragments=cities.flatMap(c=>c.rows);
  for(const b of banks)split(b,fragments.filter(x=>x.id===b.id));
  for(const c of cities){
    assert.equal(c.netGrossFlow,0);split(c,c.rows);
    const r=bank.rows.filter(r=>r.city===c.id);
    assert.equal(sum(r,'net'),c.net);assert.equal(sum(r,'paid'),c.workers);
    assert.equal(sum(r,'closing'),c.afterPay);
    assert.equal(new Set(c.rows.map(row=>row.id)).size,c.rows.length);
  }
  assert.ok(tiers.some(t=>t.netGrossFlow<0)&&tiers.some(t=>t.netGrossFlow>0));
  const page=comparisonFixture().banking;
  const tiersById=new Map(page.banks.map(([key,,tier])=>[key,tier]));
  for(const [,,branches,,list] of page.regions){
    assert.ok(branches>=list.length);
    assert.equal(new Set(list.map(([key])=>tiersById.get(key))).size,4);
  }
  assert.doesNotMatch(JSON.stringify(estimate),/"(account|actor|holder|worker|slot|records|bank_accounts)"\s*:/);
});
