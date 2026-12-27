import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {create, quote, view} from '../society/model.mjs';
import {expand} from '../../site/city2d-roam.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {originY, region, simulate, width} from '../../site/city2d-region.js';
import {address, frontage} from '../../site/city2d-jobs.js';
import {blocker} from '../../site/city2d-geometry.js';
import {walkingConnectionDistance} from '../../site/city2d-traffic-clock.js';
import {firmFoodOffer, householdShoppingNeeds, planHouseholdShopping, supermarketCategory} from './household-shopping.mjs';

const food = {sku: 'city-commodity:6', category: 'food'};
const fixture = {city: 0, worldVersion: 4, worldMs: 1000, originId: 'housing-route-fixture', budget: 40, optionalBudget: 12};

function store(doorId, metres, price, extra = {}) {
  return {
    doorId, city: 0, worldVersion: fixture.worldVersion, open: true,
    route: {doorId, originId: fixture.originId, worldVersion: fixture.worldVersion, reachable: true, metres, arrivalMs: fixture.worldMs + metres * 1000},
    hours: {opensAt: 0, closesAt: 5_000_000},
    quotes: [{...food, price, stock: 10, quantityLimit: 10}],
    ...extra
  };
}

test('household size and food on hand change required demand while only authorized budget permits other purchases', () => {
  const book = {sku: 'shop:book', category: 'entertainment', quantity: 1, essential: false};
  const single = householdShoppingNeeds({adults: 1, children: 0, days: 1, mealsOnHand: 1, requests: [book]});
  const family = householdShoppingNeeds({adults: 2, children: 1, days: 1, mealsOnHand: 1, requests: [book]});
  assert.deepEqual(single, [{...food, quantity: 1, essential: true}, book]);
  assert.deepEqual(family, [{...food, quantity: 4, essential: true}, book]);
  const supermarket = store('supermarket', 0, 7);
  supermarket.quotes.push({...book, price: 12, stock: 1, quantityLimit: 1});
  const lower = planHouseholdShopping({...fixture, budget: 15, optionalBudget: 8, needs: family, stores: [supermarket]});
  assert.deepEqual(lower.lines, [{...food, price: 7, quantity: 2, cost: 14}]);
  assert.deepEqual(lower.unfilled.map(x => x.reason), ['over-budget', 'essentials-first']);
  const higher = planHouseholdShopping({...fixture, needs: family, stores: [supermarket]});
  assert.deepEqual(higher.lines.map(x => x.quantity), [4, 1]);
  assert.equal(higher.total, 40);
  const essentialOnly = planHouseholdShopping({...fixture, optionalBudget: 0, needs: single, stores: [supermarket]});
  assert.deepEqual(essentialOnly.lines.map(x => x.sku), [food.sku]);
  assert.equal(householdShoppingNeeds({adults: 1, children: 0, days: 1}), null);
});

test('only an open, reachable and stocked offer can win; route distance and price can each decide', () => {
  const needs = [{...food, quantity: 1, essential: true}];
  const near = store('near', 150, 10);
  const far = store('far', 1800, 7);
  const options = [
    store('closed', 60, 1, {hours: {opensAt: 0, closesAt: 61_000}}),
    store('unknown', 10, 1, {hours: null}),
    store('blocked', 10, 1, {route: {reachable: false}}),
    store('stale', 10, 1, {worldVersion: 1}),
    store('empty', 20, 1, {quotes: [{...food, price: 1, stock: 0, quantityLimit: 1}]})
  ];
  const input = {...fixture, needs, stores: [...options, far, near]};
  const shortest = planHouseholdShopping(input);
  assert.equal(shortest.doorId, 'near');
  assert.deepEqual(shortest.diagnosis.map(row => row.reason), [
    'closed-on-arrival', 'hours-unknown', 'route-unverified', 'unverified-store', 'no-affordable-match'
  ]);
  assert.equal(shortest.diagnosis.at(-1).unfilled[0].reason, 'out-of-stock');
  assert.equal(planHouseholdShopping({...input, budget: 8, optionalBudget: 0}).doorId, 'far');
  assert.equal(planHouseholdShopping({...input, distanceValuePerKm: 0}).doorId, 'far');
  assert.equal(planHouseholdShopping({...input, stores: [store('legacy-at-counter', 0, 10, {hours: null})]}).status, 'proposed');
  assert.equal(planHouseholdShopping({...input, stores: [store('closed-by-owner', 0, 10, {open: false})]}).status, 'no-purchase-proposed');
  assert.equal(planHouseholdShopping({...input, originId: 'different-origin'}).status, 'no-purchase-proposed');
});

test('one trip uses a single store and mixed quotas never spend more than the available budget', () => {
  const tissues = {sku: 'facial-tissues', category: 'daily-goods', price: 4, stock: 3, quantityLimit: 2};
  const needed = [{...food, quantity: 3, essential: true},
    {category: 'daily-goods', quantity: 2, essential: true}];
  const bakery = store('bakery', 100, 10, {quotes: [{...food, price: 10, stock: 5, quantityLimit: 1}]});
  const outlets = store('outlets', 0, 1, {quotes: [tissues]});
  const result = planHouseholdShopping({...fixture, needs: needed, stores: [outlets, bakery]});
  assert.equal(result.doorId, bakery.doorId);
  assert.equal(result.total, 10);
  assert.deepEqual(result.unfilled.map(x => x.reason), ['limited-quantity', 'unlisted']);
  const duplicates = planHouseholdShopping({...fixture, needs: needed, stores: [bakery, bakery]});
  assert.equal(duplicates.status, 'no-purchase-proposed');
  assert.deepEqual(duplicates.diagnosis.map(x => x.reason), ['duplicate-store', 'duplicate-store']);
  const overlapping = {...fixture, needs: [...needed, {...tissues, quantity: 1, essential: true}], stores: [outlets]};
  assert.equal(planHouseholdShopping(overlapping).status, 'unverified-input');
});

test('the real supermarket catalog classifies merchandise and static shelf prices are never stock evidence', () => {
  const context = vm.createContext({window: {}});
  vm.runInContext(readFileSync(new URL('../../site/supermarket-data.js', import.meta.url), 'utf8'), context);
  const products = context.window.XileSupermarket;
  assert.equal(supermarketCategory(products.find(row => row.id === 'milk-toast')), 'food');
  assert.equal(supermarketCategory(products.find(row => row.id === 'facial-tissues')), 'daily-goods');
  assert.ok(products.every(row => supermarketCategory(row) !== null));
  const shelf = products.find(row => row.id === 'milk-toast');
  const missingStock = store('xile-market', 0, 0, {quotes: [{...shelf, sku: shelf.id, category: supermarketCategory(shelf), quantityLimit: 1}]});
  const unaudited = planHouseholdShopping({...fixture, stores: [missingStock], needs: [{sku: shelf.id, category: 'food', quantity: 1, essential: true}]});
  assert.equal(unaudited.diagnosis[0].reason, 'quotes-unverified');
});

test('existing retail output, mapped entrances and routed distance stay tied to their own firm', () => {
  const world = expand(region(simulate(0)), 0, () => {});
  const state = create(0);
  const city = 0;
  const bakery = address(city, 6);
  const branch = frontage(city, 1);
  const branchIndex = state.firms.length;
  state.firms.push({...state.firms[6], name: '样例便利店', form: '便利店', sites: [0, 1], stock: 2});
  world.syncFronts(state.firms);
  world.at(bakery.i * width, originY(bakery.j));
  world.at(branch.i * width, originY(branch.j));
  const firms = view(state, '', [city]).firms;
  const bakeryOffer = firmFoodOffer(world.venues.get(bakery.id), bakery.id, firms);
  assert.equal(bakeryOffer?.price, quote(state.firms[6]));
  assert.equal(bakeryOffer?.stock, state.firms[6].stock);
  const branchOffer = firmFoodOffer(world.venues.get(branch.id), branch.id, firms);
  assert.equal(branchOffer?.price, quote(state.firms[branchIndex]));
  assert.equal(branchOffer?.firm, branchIndex);
  assert.equal(firmFoodOffer(world.venues.get(branch.id), bakery.id, firms), null);
  const from = frontage(city, 0);
  const [x, y] = world.at(from.i * width, originY(from.j)).stops[from.id];
  const [u, v] = world.at(branch.i * width, originY(branch.j)).stops[branch.id];
  const mapUnits = walkingConnectionDistance({x, y}, {x: u, y: v}, {
    width: world.w, walkable: (px, py) => !blocker('street', px, py, world, true)
  });
  assert.equal(mapUnits, 440);
  const choice = planHouseholdShopping({...fixture, needs: [{...food, quantity: 1, essential: true}],
    stores: [store(branch.id, Math.ceil(mapUnits * 1000 / pixelsPerKm), branchOffer.price, {quotes: [branchOffer]})]});
  assert.deepEqual([choice.doorId, choice.lines[0].price, choice.lines[0].quantity], [branch.id, branchOffer.price, 1]);
});
