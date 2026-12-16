import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createHousingMarket,
  advanceHousingMonth,
  housingSummary,
  validateHousingMarket,
} from './housing-market.mjs';

const makeMarket = (overrides = {}) => createHousingMarket({
  periodKey: '2026-01',
  regions: [{
    id: 'metro',
    population: 10_000,
    households: 4_000,
    housingUnits: 4_050,
    occupiedUnits: 3_900,
    pipelineUnits: 80,
    constructionCapacity: 600,
    demolitionRate: 0,
    medianRent: 800,
    medianPrice: 200_000,
    averageIncome: 3_000,
    ...overrides,
  }],
});

test('creates a coherent regional housing stock and summary', () => {
  const market = makeMarket();
  assert.equal(validateHousingMarket(market), true);
  assert.equal(market.national.housingUnits, 4050);
  assert.equal(market.national.occupiedUnits, 3900);
  assert.equal(market.national.vacancyRate, 0.037);
  assert.equal(housingSummary(market).schema, 'xile-housing-market/1');
});

test('construction investment creates starts, completions and auditable stock flows', () => {
  const before = makeMarket();
  const result = advanceHousingMonth(before, '2026-02', {
    regions: { metro: { developmentInvestment: 3_600_000, demolitions: 0 } },
  });
  const after = result.state.regions.metro;
  const flow = result.receipt.stockFlows.metro;
  assert.ok(after.last.constructionStarts >= 20);
  assert.ok(after.last.completions > 0);
  assert.equal(after.housingUnits, before.regions.metro.housingUnits + flow.completions - flow.demolitions);
  assert.equal(after.pipelineUnits, before.regions.metro.pipelineUnits + flow.constructionStarts - flow.completions);
  assert.equal(flow.closingUnits, after.housingUnits);
  assert.equal(flow.closingPipelineUnits, after.pipelineUnits);
  assert.equal(result.state.national.completions, after.last.completions);
});

test('demand pressure raises rent, price and housing burden while reducing vacancy', () => {
  const before = makeMarket({ occupiedUnits: 3_850 });
  const calm = advanceHousingMonth(before, '2026-02', { regions: { metro: { demolitions: 0, demandShock: 0 } } }).state;
  const stressed = advanceHousingMonth(before, '2026-02', { regions: { metro: { demolitions: 0, demandShock: 0.35 } } }).state;
  assert.ok(stressed.regions.metro.last.shortage > calm.regions.metro.last.shortage);
  assert.ok(stressed.regions.metro.medianRent > calm.regions.metro.medianRent);
  assert.ok(stressed.regions.metro.medianPrice > calm.regions.metro.medianPrice);
  assert.ok(stressed.regions.metro.last.housingBurden > calm.regions.metro.last.housingBurden);
  assert.ok(stressed.regions.metro.last.vacancyRate <= calm.regions.metro.last.vacancyRate);
});

test('mortgage originations and payments are reflected in debt flows', () => {
  const before = makeMarket({ mortgageDebt: 3_000_000 });
  const result = advanceHousingMonth(before, '2026-02', {
    regions: { metro: { constructionStarts: 100, completions: 100, demolitions: 0, homePurchaseRate: 0.02 } },
  });
  const row = result.state.regions.metro;
  assert.ok(row.last.mortgageOriginations > 0);
  assert.ok(row.last.mortgagePayments > 0);
  assert.equal(row.mortgageDebt, before.regions.metro.mortgageDebt + row.last.mortgageOriginations - row.last.mortgagePayments);
  assert.ok(row.last.housingBurden >= 0);
  assert.ok(row.last.debtToIncome > 0);
  assert.equal(result.state.national.mortgageOriginations, row.last.mortgageOriginations);
});

test('replaying a closed month is idempotent and conflicting inputs fail', () => {
  const before = makeMarket();
  const input = { regions: { metro: { developmentInvestment: 1_800_000, demolitions: 0 } } };
  const first = advanceHousingMonth(before, '2026-02', input);
  const replay = advanceHousingMonth(first.state, '2026-02', input);
  assert.equal(replay.replayed, true);
  assert.deepEqual(replay.state, first.state);
  assert.throws(() => advanceHousingMonth(first.state, '2026-02', { regions: { metro: { demandShock: 0.4 } } }), /conflicts/);
  assert.throws(() => advanceHousingMonth(first.state, '2026-01', {}), /move forward/);
});

