import assert from 'node:assert/strict';
import test from 'node:test';
import {orderCost, shopCounter} from '../../site/city2d-enterprise.js';

function counter(shop, {kind = 1, reply} = {}) {
  const id = 'food-shop';
  const packet = {now: 1_000, account: {deposit: 80}, enterprises: {[id]: shop}};
  const actions = {
    children: [],
    append(button) { this.children.push(button); },
    replaceChildren() { this.children = []; },
    contains(button) { return this.children.includes(button); }
  };
  const title = {};
  const body = {};
  const calls = [];
  const society = {
    tradeSnapshot: () => packet,
    async compete(command) {
      calls.push(command);
      return {...packet, enterprises: {[id]: reply ?? shop}, me: {history: ['回执']}};
    }
  };
  shopCounter({id, kind, society, title, body, actions, modal: {open: true},
    button: (label, press) => ({label, press})});
  const find = pattern => actions.children.find(button => pattern.test(button.label));
  return {id, title, body, calls, find};
}

const shop = {number: '登记门牌', mine: true, open: true, price: 18, stock: 0,
  cash: orderCost, sales: 2, journal: []};

test('buyer can distinguish a sold-out shop, a closed shop and unavailable information', () => {
  const empty = counter({...shop, mine: false});
  assert.match(empty.body.textContent, /库存 0 份.*\n当前已售罄/);
  assert.equal(empty.find(/购买|进货/), undefined);
  const closed = counter({...shop, mine: false, open: false, stock: 4});
  assert.match(closed.title.textContent, /休息中/);
  assert.match(closed.body.textContent, /库存 4 份/);
  assert.equal(closed.find(/购买|进货/), undefined);
  const unknown = counter({...shop, mine: false, stock: '4'});
  assert.match(unknown.body.textContent, /库存待核实/);
  assert.equal(unknown.find(/购买|进货/), undefined);
  assert.deepEqual([...empty.calls, ...closed.calls, ...unknown.calls], []);
});

test('owner sees low stock and the exact funding gap; buyers do not see private balances', () => {
  const owner = counter({...shop, stock: 6, cash: orderCost - 1});
  assert.match(owner.body.textContent, /低库存 · 余 6 份/);
  assert.match(owner.body.textContent, /进货差 1 元/);
  assert.equal(owner.find(/^进货/), undefined);
  assert.ok(owner.find(/^购买/));
  const buyer = counter({...shop, stock: 6, cash: orderCost - 1, mine: false});
  assert.doesNotMatch(buyer.body.textContent, /低库存|进货差|企业余额/);
  assert.ok(buyer.find(/^购买/));
  const noCashEvidence = counter({...shop, cash: null});
  assert.match(noCashEvidence.body.textContent, /进货资金待核实/);
  assert.equal(noCashEvidence.find(/^进货/), undefined);
});

test('the existing order appears once and in-transit freight never becomes sellable locally', async () => {
  const placed = {...shop, cash: 0, delivery: {source: '面包房', carrier: '货运站', km: 1, due: 2000}};
  const owner = counter(shop, {reply: placed});
  await owner.find(/^进货/).press();
  assert.deepEqual(owner.calls, [{type: 'enterprise', id: owner.id, op: 'order', price: undefined}]);
  assert.match(owner.body.textContent, /补货在途 · 到货结算后才计入可售库存/);
  assert.match(owner.body.textContent, /库存 0 份/);
  assert.equal(owner.find(/^进货|^购买/), undefined);
  const delivered = counter({...shop, stock: 6, cash: 0});
  await delivered.find(/^购买/).press();
  assert.deepEqual(delivered.calls, [{type: 'enterprise', id: delivered.id, op: 'buy', price: 18}]);
});

test('warehouse threshold and the non-food counter keep their existing actions', () => {
  assert.ok(counter({...shop, stock: 18}).find(/^进货/));
  assert.equal(counter({...shop, stock: 19}).find(/^进货/), undefined);
  const clinic = counter({...shop, stock: 1, cash: 1}, {kind: 2});
  assert.doesNotMatch(clinic.body.textContent, /低库存|进货差/);
  assert.ok(clinic.find(/^进货/));
  assert.ok(clinic.find(/^预约康复/));
});
