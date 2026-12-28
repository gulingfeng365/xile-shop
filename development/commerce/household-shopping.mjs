import {mapCities} from '../../site/city2d-cities.js';
import {byDoor} from '../../site/city2d-development.js';
import {licences, shopDoorNotice} from '../../site/city2d-enterprise.js';

export const consumptionCategories = Object.freeze([
  'food', 'daily-goods', 'clothing', 'entertainment', 'furniture', 'appliances', 'medical-supplies', 'vehicles'
]);

const supermarketCategories = new Map([
  ['果蔬鲜选', 'food'], ['生鲜冷冻', 'food'], ['米面粮油', 'food'], ['面包烘焙', 'food'],
  ['饮品零食', 'food'], ['鲜奶蛋品', 'food'], ['清洁日用', 'daily-goods'], ['个人护理', 'daily-goods']
]);
const mealSku = 'city-commodity:6';
const whole = value => Number.isSafeInteger(value) && value >= 0;
const positive = value => whole(value) && value > 0;
const id = value => typeof value === 'string' && /^[A-Za-z0-9_.:-]{1,128}$/.test(value);

// The browser's static shelf provides classification only. Price and quantity
// must come from the store's current quote for the same product and location.
export function supermarketCategory(product) {
  return supermarketCategories.get(product?.aisle) ?? null;
}

export function firmFoodOffer(lot, doorId, firms) {
  const shop = shopDoorNotice(lot, doorId, firms);
  if (shop?.sector !== 6 || !shop.open || !positive(shop.price) || !whole(shop.stock)) return null;
  // Existing firm checkout quotes one unit, and a sale may change the next
  // price. A branch door can share its firm's stock with other doors.
  return {
    sku: mealSku, name: shop.product, category: 'food', price: shop.price,
    stock: shop.stock, quantityLimit: 1, firm: shop.index, doorId: shop.id
  };
}

export function enterpriseFoodOffer(doorId, enterprises) {
  const site = byDoor.get(doorId);
  const shop = enterprises?.[doorId];
  if (!site || shop?.kind !== 1 || shop.open !== true || !positive(shop.price) || !whole(shop.stock) ||
      shop.number !== `${mapCities[site.city]?.id}/${licences[1].office}/${doorId}`) return null;
  return {sku: 'enterprise-food:1', name: licences[1].item, category: 'food', doorId,
    price: shop.price, stock: shop.stock, quantityLimit: 1};
}

// Short-horizon planning assumptions. Adults request two meal units per day
// and children one. The household owner supplies actual size, the number of
// meals on hand and any other item-specific needs. A missing value stays unknown.
export function householdShoppingNeeds(input) {
  const {adults, children, days, mealsOnHand, requests = []} = input ?? {};
  if (!whole(adults) || !whole(children) || !positive(adults + children) || !positive(days) ||
      !whole(mealsOnHand) || !Array.isArray(requests)) return null;
  const target = (adults * 2 + children) * days;
  if (!whole(target) || requests.some(row => !validNeed(row, true) || row.sku === mealSku)) return null;
  const mealsToBuy = Math.max(0, target - mealsOnHand);
  const meal = {sku: mealSku, category: 'food', quantity: mealsToBuy, essential: true};
  const needs = mealsToBuy ? [meal, ...requests] : requests.slice();
  return uniqueNeeds(needs) ? needs : null;
}

function validNeed(need, exact = false) {
  return Boolean(need && (id(need.sku) || (!exact && need.sku == null)) &&
    consumptionCategories.includes(need.category) && positive(need.quantity) && typeof need.essential === 'boolean');
}

function uniqueNeeds(needs) {
  const general = needs.filter(need => need.sku == null);
  const exact = needs.filter(need => need.sku != null);
  const categories = new Set(general.map(need => need.category));
  return categories.size === general.length && new Set(exact.map(need => need.sku)).size === exact.length &&
    !exact.some(need => categories.has(need.category));
}

function storeIssue(store, {city, worldVersion, worldMs, originId}) {
  if (!id(store?.doorId) || store.city !== city || store.worldVersion !== worldVersion) return 'unverified-store';
  if (store.open !== true) return store.open === false ? 'closed' : 'hours-unknown';
  const route = store.route;
  if (route?.reachable !== true || route.originId !== originId || route.doorId !== store.doorId || route.worldVersion !== worldVersion ||
      !whole(route.metres) || !whole(route.arrivalMs) || route.arrivalMs < worldMs ||
      (route.metres === 0) !== (route.arrivalMs === worldMs)) return 'route-unverified';
  const hours = store.hours;
  // Legacy stores report their current status but do not publish future hours.
  if (hours == null) return route.metres === 0 ? null : 'hours-unknown';
  if (!whole(hours.opensAt) || !whole(hours.closesAt) || hours.opensAt >= hours.closesAt) return 'hours-unknown';
  return route.arrivalMs >= hours.opensAt && route.arrivalMs < hours.closesAt ? null : 'closed-on-arrival';
}

function storeQuotes(store) {
  if (!Array.isArray(store.quotes)) return null;
  const quotes = new Map();
  for (const quote of store.quotes) {
    if (!id(quote?.sku) || (quote.doorId != null && quote.doorId !== store.doorId) ||
        !consumptionCategories.includes(quote.category) || quotes.has(quote.sku) ||
        !positive(quote.price) || !whole(quote.stock) || !positive(quote.quantityLimit)) return null;
    quotes.set(quote.sku, quote);
  }
  return quotes;
}

function basketFor(store, quotes, needs, budget, optionalBudget, perKm) {
  const lines = [];
  const unfilled = [];
  const fulfilled = [];
  let total = 0;
  let optionalTotal = 0;
  let essentialShortfall = false;
  for (const need of needs) {
    const offered = need.sku != null ? [quotes.get(need.sku)] : [...quotes.values()];
    const matches = offered.filter(item => item?.category === need.category)
      .sort((a, b) => a.price - b.price || a.sku.localeCompare(b.sku));
    let remaining = need.quantity;
    const allowed = need.essential || !essentialShortfall;
    for (const quote of allowed ? matches : []) {
      const cash = need.essential ? budget - total : Math.min(budget - total, optionalBudget - optionalTotal);
      const count = Math.min(remaining, quote.stock, quote.quantityLimit, Math.floor(cash / quote.price));
      if (count === 0) continue;
      const cost = count * quote.price;
      lines.push({sku: quote.sku, category: quote.category, quantity: count, price: quote.price, cost});
      total += cost;
      if (!need.essential) optionalTotal += cost;
      remaining -= count;
      if (remaining === 0) break;
    }
    fulfilled.push(need.quantity - remaining);
    if (remaining > 0) {
      essentialShortfall ||= need.essential;
      const reason = allowed ? shortfallReason(matches, need.quantity, remaining) : 'essentials-first';
      unfilled.push({sku: need.sku ?? null, category: need.category, quantity: remaining, reason});
    }
  }
  return {doorId: store.doorId, metres: store.route.metres, arrivalMs: store.route.arrivalMs,
    lines, total, unfilled, fulfilled, score: total + store.route.metres * (perKm / 1000)};
}

function shortfallReason(matches, requested, remaining) {
  if (matches.length === 0) return 'unlisted';
  const unavailable = matches.reduce((missing, quote) => Math.max(0, missing - Math.min(quote.stock, quote.quantityLimit)), requested);
  if (unavailable === requested) return 'out-of-stock';
  return unavailable === remaining ? 'limited-quantity' : 'over-budget';
}

// One trip from the supplied route origin. Quotes are advisory and must be
// re-read at the counter. The planner never reserves stock, moves funds or
// turns a distance score into a charged transport cost.
export function planHouseholdShopping(input) {
  if (!input || typeof input !== 'object') return {status: 'unverified-input'};
  const {city, worldVersion, worldMs, originId, budget, optionalBudget = 0, needs, stores, distanceValuePerKm = 2} = input;
  if (!whole(city) || !mapCities[city] || !positive(worldVersion) || !whole(worldMs) || !id(originId) || !whole(budget) || !whole(optionalBudget) ||
      optionalBudget > budget || !whole(distanceValuePerKm) || !Array.isArray(needs) || !Array.isArray(stores) ||
      !needs.every(need => validNeed(need)) || !uniqueNeeds(needs)) return {status: 'unverified-input'};
  if (needs.length === 0) return {status: 'nothing-needed', budget};

  const ordered = needs.slice().sort((a, b) => Number(b.essential) - Number(a.essential));
  const doorCounts = new Map();
  for (const store of stores) if (id(store?.doorId)) doorCounts.set(store.doorId, (doorCounts.get(store.doorId) ?? 0) + 1);
  const diagnosis = [];
  let selected = null;
  for (const store of stores) {
    const issue = doorCounts.get(store?.doorId) > 1 ? 'duplicate-store' : storeIssue(store, input);
    const quotes = issue == null ? storeQuotes(store) : null;
    if (!quotes) {
      diagnosis.push({doorId: id(store?.doorId) ? store.doorId : null, reason: issue ?? 'quotes-unverified'});
      continue;
    }
    const basket = basketFor(store, quotes, ordered, budget, optionalBudget, distanceValuePerKm);
    if (basket.lines.length === 0) {
      diagnosis.push({doorId: store.doorId, reason: 'no-affordable-match', unfilled: basket.unfilled});
      continue;
    }
    if (!selected || compareBaskets(basket, selected) < 0) selected = basket;
  }
  if (!selected) return {status: 'no-purchase-proposed', budget, diagnosis};
  const {score, fulfilled, ...basket} = selected;
  return {status: 'proposed', worldVersion, budget, remainingBudget: budget - basket.total, ...basket, diagnosis};
}

function compareBaskets(a, b) {
  for (let i = 0; i < a.fulfilled.length; i++) {
    if (a.fulfilled[i] !== b.fulfilled[i]) return b.fulfilled[i] - a.fulfilled[i];
  }
  return a.score - b.score || a.total - b.total || a.metres - b.metres || a.doorId.localeCompare(b.doorId);
}
