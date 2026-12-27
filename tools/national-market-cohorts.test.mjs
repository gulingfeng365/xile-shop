// Run with node tools/national-market-cohorts.test.mjs (Node 24).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createMarket,step} from '../development/society/national-life/city2d-national-market.js';

const read = name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const source = JSON.parse(gunzipSync(Buffer.from(
  read('development/society/world63-c38-income-projection.json.gz.b64'),'base64')));
const regions = JSON.parse(read('design/world/regions.json')).filter(r=>r.tier==='city');
const ds = city=>source.districts.filter(d=>d.city===city);
const sum = (a,f)=>a.reduce((n,r)=>n+f(r),0);
const all = regions.map(r=>createMarket(r.ordinal,ds(r.ordinal),r));
assert.equal(all.length,63);
assert.equal(sum(all,s=>s.people),25000000);
assert.equal(sum(all,s=>s.households),13227834);
const groups = all.flatMap(s=>s.groups);
assert.equal(groups.length,296*2*6);
assert.equal(sum(groups,g=>g.monthlyMills),10540926986274);
for (const locality of ['urban','rural']) {
  source[locality].groups.forEach((raw,band)=>{
    const cells = groups.filter(g=>g.locality===locality && g.band===band);
    assert.equal(sum(cells,g=>g.people),raw.people);
    assert.equal(sum(cells,g=>g.households),raw.households);
    assert.equal(sum(cells,g=>g.monthlyMills),Math.round(raw.householdTotal*1000));
  });
}
function check(s,options) {
  const t = step(s,options), v=t.totals, p=s.totals;
  assert.equal(t.formal,false);
  assert.equal(t.writes,0);
  assert.equal(v.cash-p.cash,v.income-v.expenses-v.spent);
  assert.equal(v.firmCash-p.firmCash,v.profit);
  assert.equal(v.profit,v.spent-v.operatingCosts);
  assert.equal(v.inputSales,sum(t.firms.slice(1),f=>f.revenue));
  assert.equal(v.demand,v.sold+v.unaffordable+v.stockout);
  assert.equal(v.demand,v.sold+v.unmet);
  assert.equal(v.sold,sum(t.groups,g=>g.sold));
  assert.equal(v.spent,sum(t.groups,g=>g.spent));
  assert.equal(v.arrears-p.arrears,t.people+2*t.households-v.expenses);
  assert.equal(v.cash,t.cumulative.income-t.cumulative.expenses-t.cumulative.spent);
  assert.equal(v.firmCash,sum(t.firms,f=>f.openingCash)+t.cumulative.profit);
  for (const [i,f] of t.firms.entries()) {
    const before=s.firms[i];
    assert.equal(f.profit,f.cash-before.cash);
    assert.equal(f.stock,before.stock+f.produced-f.sold);
    assert.equal(f.arrears,before.arrears+f.fixedCost-(f.operatingCosts-f.produced/2));
    assert(f.stock>=0 && f.cash>=0 && f.produced<=f.capacity && f.arrears>=0);
    if (i<3) {
      assert.equal(f.produced,2*t.firms[i+1].sold);
      assert.equal(f.inputCost,t.firms[i+1].revenue);
    }
  }
  for (const [i,g] of t.groups.entries()) {
    const before=s.groups[i];
    assert(g.sold<=g.affordable && g.sold<=g.demand && g.cash>=0 && g.arrears>=0);
    assert.equal(g.cash,before.cash+g.income-g.expenses-g.spent);
    assert.equal(g.income*3000000+g.carry,before.carry+g.monthlyMills*(options?.incomePct??100));
  }
  for (const amount of Object.values(v)) assert(Number.isSafeInteger(amount));
  return t;
}

const original = structuredClone(all[0]);
assert.deepEqual(check(all[0]),check(original));
assert.deepEqual(all[0],original);
assert.deepEqual(check(JSON.parse(JSON.stringify(all[0]))),check(original));
for (const bad of [{capacityPct:-1},{incomePct:500.1},{pricePct:NaN},{capacityPct:'100'}])
  assert.throws(()=>step(original,bad));
assert.throws(()=>createMarket(0,ds(0).slice(1),regions[0]));
assert.throws(()=>createMarket(0,[...ds(0),ds(0)[0]],regions[0]));
const mismatch = structuredClone(ds(0));
mismatch[0].urban.groups[1].households--;
assert.throws(()=>createMarket(0,mismatch,regions[0]));

let states = all;
for (let d=1;d<=365;d++) {
  states = states.map(s=>check(s));
  if (d===1 || d===365) {
    const report = {};
    for (const key of ['income','spent','profit','demand','sold','stockout','unaffordable','produced'])
      report[key] = sum(states,s=>s.totals[key]);
    console.log('National day',d,report);
    assert(report.sold>22000000);
    assert(states.every(s=>s.firms.every(f=>f.produced>0)));
  }
}
assert(states.every(s=>s.totals.firmArrears===0 && s.totals.arrears===0));
assert.equal(sum(states,s=>s.cumulative.income),
  sum(groups,g=>Math.floor(g.monthlyMills*365/30000)));

// Isolate supply, prices, budgets and recovery. No free stock on restart.
const rich = check(original,{incomePct:200,capacityPct:200});
assert.equal(rich.totals.unmet,0);
const expensive = check(original,{pricePct:250});
assert(expensive.totals.unaffordable>check(original).totals.unaffordable);
const scarce = check(check(original,{capacityPct:10}),{capacityPct:10});
assert(scarce.totals.stockout>scarce.totals.sold);
let idle = original;
for (let i=0;i<90;i++) idle = check(idle,{capacityPct:0});
assert.equal(idle.totals.stock,0);
assert.equal(idle.totals.sold,0);
assert(idle.totals.firmArrears>0);
for (let i=0;i<120;i++) idle = check(idle,{capacityPct:200});
assert.equal(idle.totals.firmArrears,0);
assert(idle.totals.sold>idle.people*0.8);
let lost = original;
for (let i=0;i<30;i++) lost = check(lost,{incomePct:0});
assert.equal(lost.totals.sold,0);
assert.equal(lost.totals.arrears,30*(lost.people+2*lost.households));
for (let i=0;i<30;i++) lost = check(lost);
assert.equal(lost.totals.arrears,0);
let discounted = original;
for (let i=0;i<30;i++) discounted = check(discounted,{pricePct:10});
assert.equal(discounted.totals.stock,0);
assert(check(check(discounted)).totals.sold>0);
console.log('C38 budgets, 63-city cash and stock reconciliation, 365 days and stress recovery passed.');
