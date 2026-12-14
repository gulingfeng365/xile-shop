import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalJson, stableHash, periodFor, periodOrder, validateState, reportFromState,
  buildReports, consistencyReport, createHistory, compareRegions, series, toCsv
} from './statistics.mjs';

const base = (periodKey, total, extra = {}) => ({
  periodKey, worldMs: Date.UTC(Number(periodKey.slice(0, 4)), Number(periodKey.slice(5, 7)) - 1, 15),
  population: { total, births: 10, deaths: 4, inMigration: 6, outMigration: 2, regions: [
    { id: 'north', name: '北部', total: Math.floor(total / 2), gdp: 600, employment: 55, averageWage: 20 },
    { id: 'south', name: '南部', total: total - Math.floor(total / 2), gdp: 400, employment: 45, averageWage: 18 }
  ] },
  economy: { gdp: 1400, consumption: 700, investment: 200, publicSpending: 300, governmentSpending: 0, exports: 250, imports: 50, laborForce: 120, employment: 100, wages: 19, priceIndex: 100 },
  fiscal: { revenue: 300, spending: 300, balance: 0, publicDebt: 800 },
  education: { students: 80, graduates: 4 }, health: { patients: 30, lifeExpectancy: 76 },
  ...extra
});

test('canonical form and hash are key-order independent', () => {
  assert.equal(canonicalJson({ z: 1, a: { d: 2, c: 3 } }), '{"a":{"c":3,"d":2},"z":1}');
  assert.equal(stableHash({ b: 2, a: 1 }), stableHash({ a: 1, b: 2 }));
  assert.notEqual(stableHash({ a: 1 }), stableHash({ a: 2 }));
});

test('period helpers use the shared world calendar', () => {
  assert.equal(periodFor(Date.UTC(2080, 0, 15)), '2080-01');
  assert.equal(periodFor(Date.UTC(2080, 4, 15), 'quarter'), '2080-Q2');
  assert.equal(periodFor(Date.UTC(2080, 4, 15), 'year'), '2080');
  assert.ok(periodOrder('2080-Q2') > periodOrder('2080-Q1'));
  assert.throws(() => periodOrder('2080-00'), /invalid periodKey/);
  assert.throws(() => periodOrder('2080-13'), /invalid periodKey/);
  assert.throws(() => periodFor(Number.MAX_SAFE_INTEGER), /outside supported date range/);
});

test('consistency catches population and GDP errors', () => {
  const first = base('2080-01', 1000);
  const second = base('2080-02', 1010);
  assert.equal(consistencyReport(second, { previous: first }).ok, true);
  const broken = base('2080-02', 1011, { economy: { ...second.economy, gdp: 1401 } });
  const check = consistencyReport(broken, { previous: first });
  assert.equal(check.ok, false);
  assert.ok(check.errors.some(error => error.includes('population')));
  assert.ok(check.errors.some(error => error.includes('GDP')));
});

test('monthly and quarterly reports retain flows and end stocks', () => {
  const one = base('2080-01', 1000);
  const two = base('2080-02', 1010);
  const three = base('2080-03', 1020);
  const monthly = buildReports([one, two, three]);
  assert.equal(monthly.length, 3);
  assert.equal(monthly[1].derived.populationGrowth, 10);
  const quarterly = buildReports([one, two, three], { frequency: 'quarter' });
  assert.equal(quarterly.length, 1);
  assert.equal(quarterly[0].periodKey, '2080-Q1');
  assert.equal(quarterly[0].flow.births, 30);
  assert.equal(quarterly[0].stock.population, 1020);
});

test('history is idempotent and rejects conflicting period or event writes', () => {
  const history = createHistory();
  const one = base('2080-01', 1000);
  const saved = history.recordSnapshot(one);
  assert.equal(history.recordSnapshot(one).stateHash, saved.stateHash);
  assert.throws(() => history.recordSnapshot(base('2080-01', 1001)), /snapshot period conflict/);
  history.appendEvent({ id: 'econ:2080-01', periodKey: '2080-01', type: 'market.settlement', amount: 3 });
  history.appendEvent({ id: 'econ:2080-01', periodKey: '2080-01', type: 'market.settlement', amount: 3 });
  assert.throws(() => history.appendEvent({ id: 'econ:2080-01', periodKey: '2080-01', type: 'market.settlement', amount: 4 }), /id conflict/);
  assert.equal(history.eventCount, 1);
});

test('series, comparisons and CSV are frontend-ready', () => {
  const reports = buildReports([base('2080-01', 1000), base('2080-02', 1010)]);
  assert.deepEqual(series(reports, 'stock.gdp').map(row => row.value), [1400, 1400]);
  assert.deepEqual(compareRegions(reports[0], 'gdp', ['south']), [{ id: 'south', name: '南部', value: 400 }]);
  const csv = toCsv(series(reports, 'stock.gdp', { unit: 'currency' }), ['periodKey', 'value', 'unit']);
  assert.match(csv, /periodKey,value,unit/);
});

test('state validation rejects negative accounting quantities', () => {
  assert.throws(() => validateState(base('2080-01', 1000, { fiscal: { publicDebt: -1 } })), /publicDebt/);
  assert.throws(() => reportFromState(base('broken', 1000)), /invalid periodKey/);
});
