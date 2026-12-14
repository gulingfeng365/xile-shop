/**
 * Boundary adapter for commerce and payroll events.
 *
 * The micro systems may emit order, wage, enterprise and public-payment events
 * with application-specific fields. This module keeps only the aggregate facts
 * required by the economy kernel. Player identifiers, account identifiers and
 * arbitrary metadata are deliberately ignored.
 */
import { recordTransaction } from './economy.mjs';

export const COMMERCE_ADAPTER_VERSION = 1;

const TYPE_TO_KIND = Object.freeze({
  'order.completed': 'sale',
  'checkout.completed': 'sale',
  purchase: 'sale',
  sale: 'sale',
  'payroll.paid': 'wage',
  'wage.paid': 'wage',
  'salary.paid': 'wage',
  wage: 'wage',
  'enterprise.investment': 'investment',
  investment: 'investment',
  'tax.paid': 'tax',
  tax: 'tax',
  'benefit.paid': 'transfer',
  transfer: 'transfer',
  import: 'import',
  export: 'export',
});

const VALID_IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const VALID_PERIOD = /^[A-Za-z0-9][A-Za-z0-9:._/-]{0,95}$/;
const SOURCE_ID_FIELDS = Object.freeze([
  'eventId', 'orderId', 'paymentId', 'payrollId', 'invoiceId', 'transactionId',
]);
const AMOUNT_FIELDS = Object.freeze(['amount', 'totalAmount', 'total', 'value']);
const DEFAULT_CURRENCIES = Object.freeze(['联邦币', 'federal-credit']);

const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const round = (value, places = 6) => {
  const multiplier = 10 ** places;
  return Math.round((finite(value) + Number.EPSILON) * multiplier) / multiplier;
};

function stableDigest(value) {
  // The digest is used only as an opaque idempotency key. It is not persisted
  // with the source event and intentionally excludes player/account fields.
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  for (const byte of new TextEncoder().encode(value)) {
    hash ^= BigInt(byte);
    hash = BigInt.asUintN(64, hash * prime);
  }
  return hash.toString(16).padStart(16, '0');
}

function normaliseText(value, name, { maxLength = 256, required = true } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new TypeError(`${name} is required`);
    return null;
  }
  if (typeof value !== 'string') throw new TypeError(`${name} must be a string`);
  const text = value.trim();
  if (!text || text.length > maxLength) throw new TypeError(`${name} is invalid`);
  return text;
}

function optionalIdentifier(value, name) {
  if (value === undefined || value === null || value === '') return null;
  const text = normaliseText(value, name, { maxLength: 64 });
  if (!VALID_IDENTIFIER.test(text)) throw new TypeError(`${name} must be a stable identifier`);
  return text;
}

function eventType(event) {
  const raw = event.type ?? event.kind ?? event.eventType;
  const type = normaliseText(raw, 'event type', { maxLength: 64 }).toLowerCase();
  const kind = TYPE_TO_KIND[type];
  if (!kind) throw new TypeError(`unsupported commerce event type: ${type}`);
  return { type, kind };
}

function sourceId(event) {
  for (const field of SOURCE_ID_FIELDS) {
    if (event[field] !== undefined && event[field] !== null && event[field] !== '') {
      return normaliseText(event[field], field, { maxLength: 256 });
    }
  }
  // A player/account id is deliberately not an accepted fallback. An event
  // emitted without its own stable id cannot be made idempotent safely.
  throw new TypeError('commerce event requires a stable event or transaction id');
}

function amountOf(event) {
  for (const field of AMOUNT_FIELDS) {
    if (event[field] !== undefined && event[field] !== null) {
      const amount = typeof event[field] === 'string' ? Number(event[field]) : event[field];
      if (!Number.isFinite(amount) || amount <= 0) throw new TypeError('commerce amount must be positive');
      return round(amount);
    }
  }
  throw new TypeError('commerce event amount is required');
}

function checkCurrency(event, options) {
  const currency = event.currency ?? event.currencyCode;
  if (currency === undefined || currency === null || currency === '') return;
  const value = normaliseText(currency, 'currency', { maxLength: 32 });
  const accepted = options.acceptedCurrencies ?? DEFAULT_CURRENCIES;
  if (!Array.isArray(accepted) || accepted.length === 0 || !accepted.includes(value)) {
    throw new TypeError(`unsupported game currency: ${value}`);
  }
}

function checkPeriod(value) {
  if (value === undefined || value === null || value === '') return null;
  const period = normaliseText(value, 'periodKey', { maxLength: 96 });
  if (!VALID_PERIOD.test(period)) throw new TypeError('periodKey must be a stable period identifier');
  return period;
}

function checkWorldMs(value) {
  if (value === undefined || value === null || value === '') return null;
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError('worldMs must be a non-negative safe integer');
  return value;
}

/**
 * Convert one external event to the economy kernel's minimal transaction shape.
 * No source payload, player id, account id, email or arbitrary metadata is
 * returned. The event id is an opaque digest of the source transaction id.
 */
export function adaptCommerceEvent(event, options = {}) {
  if (!event || typeof event !== 'object' || Array.isArray(event)) throw new TypeError('commerce event must be an object');
  const { kind } = eventType(event);
  const source = sourceId(event);
  checkCurrency(event, options);
  const item = {
    eventId: `commerce-${stableDigest(`${options.namespace ?? 'xile'}:${source}`)}`,
    kind,
    amount: amountOf(event),
  };
  const periodKey = checkPeriod(event.periodKey);
  const worldMs = checkWorldMs(event.worldMs);
  const industry = optionalIdentifier(event.industry, 'industry');
  const enterpriseId = optionalIdentifier(event.enterpriseId, 'enterpriseId');
  const region = optionalIdentifier(event.region, 'region');
  if (periodKey) item.periodKey = periodKey;
  if (worldMs !== null) item.worldMs = worldMs;
  if (industry) item.industry = industry;
  if (enterpriseId) item.enterpriseId = enterpriseId;
  if (region) item.region = region;
  return Object.freeze(item);
}

/**
 * Adapt a batch and collapse exact duplicates. Conflicting facts for one
 * source event id are rejected before they reach the economy ledger.
 */
export function adaptCommerceEvents(events, options = {}) {
  if (!Array.isArray(events)) throw new TypeError('commerce events must be an array');
  const unique = new Map();
  for (const event of events) {
    const item = adaptCommerceEvent(event, options);
    const prior = unique.get(item.eventId);
    if (!prior) {
      unique.set(item.eventId, item);
    } else if (JSON.stringify(prior) !== JSON.stringify(item)) {
      throw new Error(`commerce event id conflict: ${item.eventId}`);
    }
  }
  return [...unique.values()];
}

/**
 * Apply sanitized commerce events to an economy state. `recordTransaction`
 * supplies the second idempotency check when a batch is retried.
 */
export function applyCommerceEvents(state, events, options = {}) {
  let next = state;
  for (const event of adaptCommerceEvents(events, options)) next = recordTransaction(next, event);
  return next;
}
