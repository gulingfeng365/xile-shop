import test from 'node:test';
import assert from 'node:assert/strict';
import { createEconomy, registerEnterprise, recordTransaction, advanceMonth, advanceMonths, validateEconomy, economySummaryTables } from './economy.mjs';

function fixture() {
  return createEconomy({
    households: { population: 10000, laborForce: 6200, employed: 5600, avgWage: 20, consumption: 60000 },
    enterprises: [
      { id: 'farm-1', industry: 'agriculture', region: 'north', employees: 300, wage: 18, productivity: 4, capacity: 1200, price: 5, cash: 10000, fixedAssets: 20000 },
      { id: 'factory-1', industry: 'manufacturing', region: 'north', employees: 450, wage: 25, productivity: 3, capacity: 1350, price: 20, cash: 30000, debt: 4000, fixedAssets: 70000 },
      { id: 'service-1', industry: 'services', region: 'capital', employees: 900, wage: 22, productivity: 2, capacity: 1800, price: 15, cash: 20000 },
    ],
  });
}

test('initial state has real enterprise accounting', () => {
  const state = fixture();
  assert.equal(validateEconomy(state).ok, true);
  assert.equal(state.indicators.enterpriseCount, 3);
  for (const firm of Object.values(state.enterprises)) assert.equal(firm.assets, firm.liabilities + firm.equity);
});

test('recorded transaction is idempotent and feeds the next period', () => {
  let state = fixture();
  state = recordTransaction(state, { eventId: 'sale-1', periodKey: 'month:1', kind: 'sale', amount: 2400, industry: 'manufacturing', enterpriseId: 'factory-1' });
  const replay = recordTransaction(state, { eventId: 'sale-1', periodKey: 'month:1', kind: 'sale', amount: 2400, industry: 'manufacturing', enterpriseId: 'factory-1' });
  assert.deepEqual(replay, state);
  assert.throws(() => recordTransaction(state, { eventId: 'sale-1', periodKey: 'month:1', kind: 'sale', amount: 2400, industry: 'services', enterpriseId: 'factory-1' }), /conflict/);
  assert.throws(() => recordTransaction(state, { eventId: 'sale-1', periodKey: 'month:2', kind: 'sale', amount: 2400, industry: 'manufacturing', enterpriseId: 'factory-1' }), /conflict/);
  const next = advanceMonth(state, { periodKey: 'month:1', demandByIndustry: { manufacturing: 10000 } });
  assert.equal(next.history.length, 1);
  assert.equal(next.history[0].recordedSales, 2400);
  assert.equal(next.indicators.consumption, 2400);
  assert.ok(next.history[0].nominalGdp >= 0);
  assert.equal(validateEconomy(next).ok, true);
});

test('period retry does not duplicate a month', () => {
  const state = fixture();
  const inputs = { periodKey: 'month:1', demandByIndustry: { services: 1000 } };
  const first = advanceMonth(state, inputs);
  const retry = advanceMonth(first, inputs);
  assert.deepEqual(retry, first);
  assert.equal(first.periodIndex, 1);
  assert.throws(() => advanceMonth(first, { periodKey: 'month:1', demandByIndustry: { services: 1001 } }), /period input conflict/);
});

test('wage receipts deduplicate by event and period while later periods remain separate', () => {
  let state = fixture();
  const january = { eventId: 'wage-2026-01', periodKey: '2026-01', kind: 'wage', amount: 40, currency: 'federal-credit', currencyUnit: 'major', worldMs: 1000 };
  state = recordTransaction(state, january);
  state = recordTransaction(state, { ...january });
  assert.equal(state.events.length, 1);
  state = recordTransaction(state, { ...january, eventId: 'wage-2026-02', periodKey: '2026-02', amount: 55, worldMs: 2000 });
  const february = advanceMonth(advanceMonth(state, { periodKey: '2026-01' }), { periodKey: '2026-02' });
  assert.equal(february.history[0].recordedWages, 40);
  assert.equal(february.history[1].recordedWages, 55);
  assert.equal(february.events.length, 2);
});

test('causal demand can raise output and employment while losses can bankrupt', () => {
  let state = fixture();
  const before = state.indicators;
  state = advanceMonth(state, { periodKey: 'month:1', demandByIndustry: { services: 100000, manufacturing: 50000 } });
  assert.ok(state.indicators.output >= before.output);
  assert.ok(state.enterprises['service-1'].employees >= 900);
  let failing = createEconomy({ households: { population: 1000, laborForce: 700, employed: 100 }, enterprises: [
    { id: 'weak', industry: 'services', region: 'capital', employees: 20, wage: 1000, productivity: 1, capacity: 20, price: 1, cash: 0, fixedAssets: 0 },
  ] });
  for (let i = 1; i <= 13; i += 1) failing = advanceMonth(failing, { periodKey: `month:${i}`, demandByIndustry: { services: 0 } });
  assert.equal(failing.enterprises.weak.status, 'bankrupt');
  assert.equal(validateEconomy(failing).ok, true);
});

test('batch advancement preserves period order and historical reports', () => {
  const state = advanceMonths(fixture(), 6);
  assert.equal(state.periodIndex, 6);
  assert.equal(state.history.length, 6);
  assert.deepEqual(state.history.map(x => x.periodIndex), [1, 2, 3, 4, 5, 6]);
  assert.equal(validateEconomy(state).ok, true);
});

test('enterprise registration is separate from period processing', () => {
  const next = registerEnterprise(fixture(), { id: 'new-co', industry: 'construction', region: 'east', employees: 30, productivity: 2, capacity: 60, price: 40 });
  assert.ok(next.enterprises['new-co']);
  assert.equal(next.indicators.enterpriseCount, 4);
  assert.equal(validateEconomy(next).ok, true);
});

test('review tables reconcile employment, payroll and GDP subtotals', () => {
  const state = advanceMonth(fixture(), { periodKey: '2026-01', demandByIndustry: { services: 10000, manufacturing: 8000 } });
  const tables = economySummaryTables(state);
  const industries = tables.employment.filter(row => row.level === 'industry');
  const gdpIndustries = tables.gdp.filter(row => row.level === 'industry');
  const round = value => Math.round(value * 1e5) / 1e5;
  assert.equal(tables.periodKey, '2026-01');
  assert.equal(industries.reduce((total, row) => total + row.employment, 0), tables.employment[0].employment);
  assert.equal(round(industries.reduce((total, row) => total + row.payroll, 0)), round(tables.employment[0].payroll));
  assert.equal(round(gdpIndustries.reduce((total, row) => total + row.nominalGdp, 0)), round(tables.gdp[0].nominalGdp));
  assert.equal(round(gdpIndustries.reduce((total, row) => total + row.realGdp, 0)), round(tables.gdp[0].realGdp));
  assert.ok(tables.gdp.some(row => row.level === 'enterprise' && row.id === 'service-1'));
});
