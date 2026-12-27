import assert from 'node:assert/strict';
import test from 'node:test';
import {create} from '../society/model.mjs';
import {guest, sandbox} from '../society/preview.mjs';
import worker from '../society/worker.mjs';
import {districtSites} from '../../site/city2d-development.js';
import {enterpriseFoodOffer, planHouseholdShopping} from './household-shopping.mjs';

test('the original food-counter transaction consumes delivered stock once and rejects competitors and replays', async t => {
  const env = sandbox();
  t.after(() => env.db.close());
  let worldMs = 3_600_000;
  env.WORLD_CLOCK.fetch = () => Response.json({worldMs, rate: 50, paused: false});
  const origin = 'http://127.0.0.1';
  const city = 0;
  const doorId = districtSites.find(site => site.city === city && site.slot === 2).id;
  const pulse = env.db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)');
  const stand = (person, room = doorId + ':1', vehicle = 0) => pulse.run(person.id, person.id, room, 420, 250, vehicle, Date.now());
  const state = create(worldMs);
  state.development ??= {};
  state.development[doorId] = {kind: 1, phase: 'open'};
  env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
  const owner = await guest(env.db, 120);
  const customers = await Promise.all(Array.from({length: 7}, () => guest(env.db, 18)));
  const poor = await guest(env.db, 17);
  const balance = person => env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(person.id).deposit;
  const command = (op, request, price) => ({type: 'enterprise', id: doorId, op, request, price});
  const http = (person, body) => worker.fetch(new Request(origin + '/api/world/society', {
    ...(body ? {method: 'POST', body: JSON.stringify(body)} : {}),
    headers: {origin, 'Content-Type': 'application/json', ...(person ? {cookie: 'trial_id=' + person.token} : {})}
  }), env);
  const success = async (person, body) => {
    const response = await http(person, body);
    assert.equal(response.status, 200, await response.clone().text());
    return response.json();
  };

  stand(owner);
  await success(owner, command('register', 'register-food-counter'));
  stand(customers[0]);
  assert.equal((await http(customers[0], command('order', 'foreign-supplier-order'))).status, 409);
  const ordered = await success(owner, command('order', 'order-one-delivery'));
  assert.equal(ordered.enterprises[doorId].stock, 0);
  assert.equal(ordered.enterprises[doorId].cash, 72);
  const delivery = ordered.enterprises[doorId].delivery;
  assert.match(delivery.source, /面包房/);
  assert.equal((await success(owner, command('order', 'order-one-delivery'))).replay, true);

  await success(owner, command('open', 'open-registered-counter'));
  worldMs = delivery.due - 1;
  const before = await success(customers[0]);
  assert.equal(before.enterprises[doorId].stock, 0);
  assert.ok(!('delivery' in before.enterprises[doorId]));
  assert.equal((await http(customers[0], command('buy', 'arriving-not-available', 18))).status, 409);
  worldMs = delivery.due;
  const delivered = await success(customers[0]);
  assert.equal(delivered.enterprises[doorId].stock, 6);
  const offer = enterpriseFoodOffer(doorId, delivered.enterprises);
  const worldVersion = delivered.worldVersion ?? env.db.prepare('SELECT version FROM society_world').get().version;
  const originId = 'counter-test-position';
  const plan = planHouseholdShopping({city, worldVersion, worldMs, originId, budget: delivered.account.deposit,
    needs: [{sku: offer.sku, category: 'food', essential: true, quantity: 1}],
    stores: [{doorId, city, worldVersion, open: true, quotes: [offer],
      route: {doorId, worldVersion, originId, reachable: true, metres: 0, arrivalMs: worldMs}}]});
  assert.equal(plan.status, 'proposed');
  assert.equal(plan.total, offer.price);

  const first = customers[0];
  const buy = command('buy', 'first-supplied-meal', offer.price);
  assert.equal((await http(null, buy)).status, 401);
  stand(first, 'street');
  assert.equal((await http(first, buy)).status, 409);
  stand(first, doorId + ':1', 1);
  assert.equal((await http(first, buy)).status, 409);
  stand(first);
  assert.equal((await http(first, {...buy, price: 1})).status, 409);
  stand(poor);
  assert.equal((await http(poor, buy)).status, 409);
  assert.equal(balance(poor), 17);
  const bought = await success(first, buy);
  assert.equal(bought.me.energy - delivered.me.energy, 12);
  assert.equal(bought.account.deposit, 0);
  assert.equal(bought.enterprises[doorId].stock, 5);
  assert.equal((await success(first, buy)).replay, true);
  assert.equal((await http(first, {...buy, price: 17})).status, 409);

  for (const [index, customer] of customers.slice(1, 5).entries()) {
    stand(customer);
    await success(customer, command('buy', 'middle-supplied-meal-' + index, offer.price));
  }
  const lastCustomers = customers.slice(5);
  for (const customer of lastCustomers) stand(customer);
  const race = await Promise.all(lastCustomers.map((customer, index) =>
    http(customer, command('buy', 'last-supplied-meal-' + index, offer.price))));
  assert.deepEqual(race.map(response => response.status).sort(), [200, 409]);
  assert.deepEqual(lastCustomers.map(balance).sort((a, b) => a - b), [0, 18]);
  const end = await success(owner);
  assert.equal(end.enterprises[doorId].sales, 6);
  assert.equal(end.enterprises[doorId].stock, 0);
  assert.equal(end.enterprises[doorId].cash, 174);
  const receipts = env.db.prepare('SELECT request_id,delta FROM society_receipts WHERE delta<0').all();
  assert.equal(receipts.filter(row => row.request_id === buy.request).length, 1);
  assert.equal(receipts.filter(row => row.delta === -18).length, 6);
});
