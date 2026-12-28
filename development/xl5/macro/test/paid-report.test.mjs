import assert from 'node:assert/strict';
import test from 'node:test';
import report from '../evidence/paid-month.json' with {type:'json'};
import manifest from '../manifest.json' with {type:'json'};
import {lifePin,monthEnd} from '../fixtures/life-sample.mjs';
import {pin} from '../src/engine.mjs';
import {sum} from '../src/calibration.mjs';

const {firms,days,statistics,receipt,households}=report;
const {flow,cities,industries}=firms;
const rules=manifest.isolatedScenario.calculationRules;
test('first 30 original closes, 296 payrolls and funded employers reconcile',()=>{
  assert.equal(report.formal,false);
  assert.equal(report.reference,lifePin);assert.equal(report.calibration,pin);
  assert.equal(receipt.digest,monthEnd);assert.equal(days.at(-1).digest,monthEnd);
  assert.equal(days.length,30);assert.equal(receipt.rows.length,296);
  assert.equal(new Set(receipt.rows.map(q=>q.district)).size,296);
  assert.equal(new Set(receipt.rows.map(q=>q.city)).size,63);
  assert.equal(receipt.population,25000000);
  for(const k of ['gross','shifts','payees','population','active'])assert.equal(sum(receipt.rows,q=>q[k]),receipt[k]);
  assert.equal(receipt.payees,12531590);assert.equal(receipt.active,12499988);
  assert.equal(sum(days,q=>q.paidShifts),receipt.shifts);assert.equal(sum(days,q=>q.gross),receipt.gross);
  assert.equal(receipt.gross,flow.wages);assert.equal(receipt.gross,firms.country.payroll);
  assert.equal(statistics.minimumFullMonth,rules.minimumGrossCents);
  assert.ok(Math.abs(statistics.medianEquivalent/rules.nationalMedianGrossCents-1)<.002);
  assert.equal(firms.restored,true);
  assert.equal(cities.length,63);assert.equal(firms.states,12);
  assert.equal(sum(industries,r=>r.firms),1184);
  for(const k of ['shortfall','losses','failures','wagesUncovered','costsUncovered'])
    assert.equal(sum(industries,q=>q[k]),0);
  for(const r of industries){
    assert.equal(r.revenue,r.consumption+r.procurement+r.investment+r.publicPurchases);
    assert.equal(r.cashAfter,r.cashBefore+r.revenue-r.cashDue-r.distribution);
  }
  for(const c of cities){
    assert.equal(c.gap,0);
    const rows=receipt.rows.filter(q=>q.city===c.id);
    assert.equal(sum(rows,q=>q.gross),c.payroll);
    assert.equal(sum(rows,q=>q.shifts),c.wageShifts);
    for(const h of households)assert.equal(h.cities.find(d=>d.id===c.id).gross,c.payroll);
  }
});

test('all households have reserves and funded income, business distributions are separate',()=>{
  const [base,scenario]=households;
  assert.equal(rules.payroll.credit,'worker-personal-net');
  assert.equal(rules.payroll.giniIsExactTarget,false);
  assert.equal(base.all.homes,13227834);assert.equal(base.all.people,receipt.population);
  assert.equal(base.all.workers,receipt.payees);assert.equal(base.all.noAdultOpening,0);
  assert.equal(base.all.noIncome,0);assert.equal(base.all.foodShort,0);
  assert.ok(base.all.fixedShort>0&&base.all.rentShort>base.all.fixedShort);
  assert.equal(base.retained,flow.householdSurplus);assert.equal(base.all.surplus,0);
  assert.equal(base.income.gini,0.2577921978060502);
  assert.equal(scenario.all.surplus,flow.householdSurplus);
  for(const h of households){
    assert.equal(h.all.income+h.retained,flow.disposable);
    assert.equal(h.all.gross-h.all.deductions,flow.wages-flow.deductions);
    assert.equal(h.all.support+h.all.pension,flow.returns);
    for(const k of Object.keys(h.all))assert.equal(sum(h.cities,r=>r[k]),h.all[k]);
  }
  assert.doesNotMatch(JSON.stringify(report),/"(flags|records|user_id|actor|families|cashWeight|staff|charges)"\s*:/);
});
