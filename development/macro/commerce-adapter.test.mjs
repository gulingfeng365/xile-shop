import test from 'node:test';
import assert from 'node:assert/strict';
import { createEconomy, advanceMonth, economySummaryTables } from './economy.mjs';
import { adaptCommerceEvent, adaptCommerceEvents, adaptLifeWorkforceAggregate, applyCommerceEvents, LIFE_WORKFORCE_SCHEMA } from './commerce-adapter.mjs';

test('adapts an explicitly denominated order and removes player/account data', () => {
  const event = adaptCommerceEvent({
    type: 'order.completed', version: 1, sourceRevision: 4, eventId: 'commerce-event-1001',
    orderId: 'order-1001', amount: '250.50', amountUnit: 'major', currency: 'federal-credit',
    industry: 'services', region: 'central', periodKey: '2026-01', worldMs: 1234,
    playerId: 'player-secret', accountId: 'account-secret', email: 'a@example.invalid',
    metadata: { address: 'private' },
  });
  assert.equal(event.kind, 'sale');
  assert.equal(event.amount, 250.5);
  assert.equal(event.currency, 'federal-credit');
  assert.equal(event.currencyUnit, 'major');
  assert.equal(event.industry, 'services');
  assert.equal(event.region, 'central');
  assert.equal(event.worldMs, 1234);
  assert.equal(event.periodKey, '2026-01');
  assert.match(event.eventId, /^commerce-[0-9a-f]{16}$/);
  for (const key of ['playerId', 'accountId', 'email', 'metadata', 'payer', 'payee']) assert.equal(Object.hasOwn(event, key), false);
  assert.equal(JSON.stringify(event).includes('secret'), false);
});

test('collapses exact duplicates and rejects any conflicting event fact', () => {
  const base = { type: 'wage.paid', payrollId: 'payroll-1', amount: 40, amountUnit: 'major', currency: 'federal-credit',
    region: 'central', enterpriseId: 'central-services', periodKey: '2026-01', worldMs: 100, sourceRevision: 2 };
  const legacy = { legacySynthetic: true };
  const [one] = adaptCommerceEvents([base, { ...base }], legacy);
  assert.equal(adaptCommerceEvents([base, { ...base }], legacy).length, 1);
  assert.throws(() => adaptCommerceEvents([base, { ...base, amount: 41 }], legacy), /event id conflict/);
  assert.throws(() => adaptCommerceEvents([base, { ...base, sourceRevision: 3 }], legacy), /event id conflict/);
  assert.throws(() => adaptCommerceEvents([base, { ...base, periodKey: '2026-02' }], legacy), /event id conflict/);
  assert.equal(one.kind, 'wage');
});

test('adapts the SHARK receipt envelope only with explicit currency scale and successful status', () => {
  const receipt = {
    type: 'payroll.paid', version: 1, sourceRevision: 7, eventId: 'receipt-1', requestId: 'request-1',
    worldMs: 1234, periodKey: '2026-01', amountMinor: '25050', currency: 'federal-credit', status: 'success',
    payer: 'player-identity', payee: 'enterprise-identity', playerId: 'private-player',
  };
  const options = { acceptedCurrencies: ['federal-credit'], minorUnitDivisors: { 'federal-credit': 100 } };
  const event = adaptCommerceEvent(receipt, options);
  assert.equal(event.kind, 'wage');
  assert.equal(event.amount, 250.5);
  assert.equal(event.sourceRevision, 7);
  assert.equal(event.periodKey, '2026-01');
  assert.equal(event.worldMs, 1234);
  assert.equal(Object.hasOwn(event, 'payer'), false);
  assert.equal(Object.hasOwn(event, 'payee'), false);
  assert.equal(Object.hasOwn(event, 'playerId'), false);
  assert.throws(() => adaptCommerceEvent(receipt, { minorUnitDivisors: options.minorUnitDivisors }), /acceptedCurrencies/);
  assert.throws(() => adaptCommerceEvent(receipt, { acceptedCurrencies: options.acceptedCurrencies }), /minorUnitDivisors/);
  assert.throws(() => adaptCommerceEvent(receipt, { acceptedCurrencies: ['federal-credit'], minorUnitDivisors: {} }), /unknown currency unit/);
  assert.throws(() => adaptCommerceEvent({ ...receipt, status: 'pending' }, options), /not successful/);
  assert.throws(() => adaptCommerceEvent({ ...receipt, version: 2 }, options), /receipt version/);
  assert.throws(() => adaptCommerceEvent({ ...receipt, worldMs: undefined }, options), /worldMs/);
  assert.throws(() => adaptCommerceEvent({ ...receipt, currency: 'USD' }, options), /unsupported game currency/);
});

test('requires versioned commerce metadata except for the explicit synthetic legacy path', () => {
  const legacy = { type: 'order.completed', orderId: 'synthetic-order', amount: 12, amountUnit: 'major', currency: 'federal-credit' };
  assert.throws(() => adaptCommerceEvent(legacy), /version/);
  assert.equal(adaptCommerceEvent(legacy, { legacySynthetic: true }).amount, 12);
  const versioned = { ...legacy, version: 1, sourceRevision: 2, eventId: 'order-event', worldMs: 4000, periodKey: '2026-01' };
  assert.equal(adaptCommerceEvent(versioned).sourceRevision, 2);
  for (const field of ['sourceRevision', 'eventId', 'worldMs', 'version']) {
    const incomplete = { ...versioned };
    delete incomplete[field];
    assert.throws(() => adaptCommerceEvent(incomplete));
  }
});

test('refuses missing identifiers, currency, amount unit and untrusted currency aliases', () => {
  const legacy = { legacySynthetic: true };
  assert.throws(() => adaptCommerceEvent({ type: 'sale', playerId: 'p1', amount: 1, amountUnit: 'major', currency: 'federal-credit' }, legacy), /stable event or transaction id/);
  assert.throws(() => adaptCommerceEvent({ type: 'sale', orderId: 'o1', amount: 1, amountUnit: 'major' }, legacy), /currency is required/);
  assert.throws(() => adaptCommerceEvent({ type: 'sale', orderId: 'o1', amount: 1, currency: 'USD', amountUnit: 'major' }, legacy), /unsupported game currency/);
  assert.throws(() => adaptCommerceEvent({ type: 'sale', orderId: 'o1', amount: 1, currency: 'federal-credit' }, legacy), /amount unit/);
  assert.throws(() => adaptCommerceEvent({ type: 'sale', orderId: 'o1', amount: 100, currency: 'federal-credit', amountUnit: 'minor' }, legacy), /unknown currency unit/);
});

test('adapts sanitized LIFE employment and payroll aggregates without identity fields', () => {
  const source = {
    schema: LIFE_WORKFORCE_SCHEMA, version: 1, sourceRevision: 8, eventId: 'life-workforce-2026-01',
    worldMs: 1234, periodKey: '2026-01', currency: 'federal-credit', currencyUnit: 'major',
    laborForce: 120, employed: 100, payroll: 5000, byIndustryComplete: true,
    byIndustry: [
      { industry: 'services', employed: 60, payroll: 3600 },
      { industry: 'manufacturing', employed: 40, payroll: 1400 },
    ],
    playerId: 'should-not-copy', accountId: 'should-not-copy',
  };
  const workforce = adaptLifeWorkforceAggregate(source, { acceptedCurrencies: ['federal-credit'] });
  assert.equal(workforce.employed, 100);
  assert.equal(workforce.unemployment, 20);
  assert.equal(workforce.averageWage, 50);
  assert.equal(workforce.byIndustry[0].industry, 'manufacturing');
  assert.equal(Object.hasOwn(workforce, 'playerId'), false);
  assert.equal(Object.hasOwn(workforce, 'accountId'), false);
  const options = { acceptedCurrencies: ['federal-credit'] };
  assert.throws(() => adaptLifeWorkforceAggregate({ ...source, currencyUnit: 'per-shift' }, options), /payroll unit/);
  assert.throws(() => adaptLifeWorkforceAggregate({ ...source, currency: 'USD' }, options), /unsupported game currency/);
  assert.throws(() => adaptLifeWorkforceAggregate({ ...source, payroll: undefined }, options), /payroll/);
  assert.throws(() => adaptLifeWorkforceAggregate({ ...source, employed: 121 }, options), /cannot exceed/);
  assert.throws(() => adaptLifeWorkforceAggregate({ ...source, byIndustry: [{ industry: 'services', employed: 101, payroll: 5000 }] }, options), /exceed/);
  assert.throws(() => adaptLifeWorkforceAggregate({ ...source, byIndustry: [...source.byIndustry, source.byIndustry[0]] }, options), /duplicate/);
  assert.throws(() => adaptLifeWorkforceAggregate({ ...source, byIndustry: [{ industry: 'services', employed: 99, payroll: 4900 }] }, options), /complete LIFE industry rows/);
});

test('applies sanitized receipts idempotently, records wages once, and emits observed employment/GDP tables', () => {
  let state = createEconomy({
    periodKey: '2026-01', currency: 'federal-credit', currencyUnit: 'major',
    industries: [{ id: 'services', demandWeight: 1, priceIndex: 100 }],
    enterprises: [{ id: 'central-services', industry: 'services', region: 'central', employees: 10, cash: 1000, fixedAssets: 100 }],
    households: { population: 100, laborForce: 60, employed: 55, avgWage: 12 },
  });
  const receipt = {
    type: 'payroll.paid', version: 1, sourceRevision: 1, eventId: 'payroll-event-1', requestId: 'payroll-request-1',
    payer: 'synthetic-worker', payee: 'synthetic-enterprise', amountMinor: 2000, currency: 'federal-credit',
    status: 'paid', periodKey: '2026-01', worldMs: 1000,
  };
  const options = { acceptedCurrencies: ['federal-credit'], minorUnitDivisors: { 'federal-credit': 100 } };
  const once = applyCommerceEvents(state, [receipt], options);
  const twice = applyCommerceEvents(once, [receipt], options);
  assert.equal(Object.keys(once.receipts).filter(key => key.startsWith('commerce-')).length, 1);
  assert.deepEqual(twice.receipts, once.receipts);
  assert.equal(twice.events.length, once.events.length);
  state = advanceMonth(once, { periodKey: '2026-01' });
  assert.equal(state.history[0].recordedWages, 20);
  const life = adaptLifeWorkforceAggregate({
    schema: LIFE_WORKFORCE_SCHEMA, version: 1, sourceRevision: 2, eventId: 'life-2026-01', worldMs: 1000,
    periodKey: '2026-01', currency: 'federal-credit', currencyUnit: 'major', laborForce: 20, employed: 18, payroll: 900,
    byIndustry: [{ industry: 'services', employed: 18, payroll: 900 }], byIndustryComplete: true,
  }, { acceptedCurrencies: ['federal-credit'] });
  const tables = economySummaryTables(state, { lifeWorkforce: life });
  assert.equal(tables.employment.find(row => row.level === 'life-observed').employment, 18);
  assert.equal(tables.employment.find(row => row.level === 'life-observed').averageWage, 50);
  assert.equal(tables.employment.find(row => row.level === 'life-observed').industryCoverage, 'complete');
  assert.equal(tables.employment[0].recordedPayroll, 20);
  assert.throws(() => economySummaryTables(state, { lifeWorkforce: { ...life, periodKey: '2026-02' } }), /period/);
});
