import test from 'node:test';
import assert from 'node:assert/strict';
import { createEconomy } from './economy.mjs';
import { adaptCommerceEvent, adaptCommerceEvents, applyCommerceEvents } from './commerce-adapter.mjs';

test('adapts an order to a minimal sale transaction and removes player data', () => {
  const event = adaptCommerceEvent({
    type: 'order.completed', orderId: 'order-1001', amount: '250.50', currency: '联邦币',
    industry: 'services', region: 'central', worldMs: 1234,
    playerId: 'player-secret', accountId: 'account-secret', email: 'a@example.invalid',
    metadata: { address: 'private' },
  });
  assert.equal(event.kind, 'sale');
  assert.equal(event.amount, 250.5);
  assert.equal(event.industry, 'services');
  assert.equal(event.region, 'central');
  assert.equal(event.worldMs, 1234);
  assert.match(event.eventId, /^commerce-[0-9a-f]{16}$/);
  assert.equal(Object.hasOwn(event, 'playerId'), false);
  assert.equal(Object.hasOwn(event, 'accountId'), false);
  assert.equal(Object.hasOwn(event, 'email'), false);
  assert.equal(Object.hasOwn(event, 'metadata'), false);
  assert.equal(JSON.stringify(event).includes('secret'), false);
});

test('collapses exact duplicate events and rejects conflicting reuse of an id', () => {
  const base = { type: 'wage.paid', payrollId: 'payroll-1', amount: 40, region: 'central', enterpriseId: 'central-services' };
  const [one] = adaptCommerceEvents([base, { ...base }]);
  assert.equal(adaptCommerceEvents([base, { ...base }]).length, 1);
  assert.throws(() => adaptCommerceEvents([base, { ...base, amount: 41 }]), /event id conflict/);
  assert.equal(one.kind, 'wage');
});

test('refuses player id fallback and unsupported currency', () => {
  assert.throws(() => adaptCommerceEvent({ type: 'sale', playerId: 'p1', amount: 1 }), /stable event or transaction id/);
  assert.throws(() => adaptCommerceEvent({ type: 'sale', orderId: 'o1', amount: 1, currency: 'USD' }), /unsupported game currency/);
});

test('applies sanitized events idempotently to the economy ledger', () => {
  const initial = createEconomy({
    periodKey: '2026-01',
    industries: [{ id: 'services', demandWeight: 1, priceIndex: 100 }],
    enterprises: [{ id: 'central-services', industry: 'services', region: 'central', employees: 10, cash: 1000, fixedAssets: 100 }],
    households: { population: 100, laborForce: 60, employed: 55, avgWage: 12 },
  });
  const events = [{ type: 'order.completed', orderId: 'o-1', amount: 20, industry: 'services', enterpriseId: 'central-services', region: 'central', periodKey: '2026-01' }];
  const once = applyCommerceEvents(initial, events);
  const twice = applyCommerceEvents(once, events);
  assert.equal(Object.keys(once.receipts).length, 1);
  assert.deepEqual(twice.receipts, once.receipts);
  assert.equal(twice.events.length, once.events.length);
});
