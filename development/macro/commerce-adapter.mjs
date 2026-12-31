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
export const LIFE_WORKFORCE_SCHEMA = 'xile-life-workforce-aggregate/1';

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
  'eventId', 'requestId', 'orderId', 'paymentId', 'payrollId', 'invoiceId', 'transactionId',
]);
const AMOUNT_FIELDS = Object.freeze(['amount', 'totalAmount', 'total', 'value']);
const DEFAULT_CURRENCIES = Object.freeze(['联邦币', 'federal-credit']);
const SUCCESS_STATUSES = Object.freeze(['success', 'succeeded', 'settled', 'completed', 'paid']);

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

function eventType(event, options = {}) {
  const raw = event.type ?? event.kind ?? event.eventType ?? options.kind;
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

function checkedMinorUnits(value) {
  if (typeof value === 'string' && !/^[0-9]+$/.test(value)) throw new TypeError('amountMinor must be an integer');
  if (typeof value !== 'string' && !Number.isSafeInteger(value)) throw new TypeError('amountMinor must be a safe integer or decimal string');
  let amount;
  try { amount = BigInt(value); } catch { throw new TypeError('amountMinor must be an integer'); }
  if (amount <= 0n) throw new TypeError('commerce amount must be positive');
  if (amount > BigInt(Number.MAX_SAFE_INTEGER)) throw new TypeError('commerce amount exceeds the exact economy range');
  return Number(amount);
}

function currencyOf(event, options) {
  const currency = event.currency ?? event.currencyCode ?? options.currency;
  if (currency === undefined || currency === null || currency === '') throw new TypeError('commerce currency is required');
  const value = normaliseText(currency, 'currency', { maxLength: 32 });
  const accepted = options.acceptedCurrencies ?? DEFAULT_CURRENCIES;
  if (!Array.isArray(accepted) || accepted.length === 0 || !accepted.includes(value)) {
    throw new TypeError(`unsupported game currency: ${value}`);
  }
  return value;
}

function divisorFor(currency, options) {
  const map = options.minorUnitDivisors;
  const divisor = map && Object.hasOwn(map, currency) ? map[currency] : null;
  if (!Number.isSafeInteger(divisor) || divisor <= 0) throw new TypeError(`unknown currency unit for ${currency}`);
  return divisor;
}

function amountOf(event, currency, options) {
  if (event.amountMinor !== undefined && event.amountMinor !== null) {
    const minor = checkedMinorUnits(event.amountMinor);
    return round(minor / divisorFor(currency, options));
  }
  for (const field of AMOUNT_FIELDS) {
    if (event[field] !== undefined && event[field] !== null) {
      const amount = typeof event[field] === 'string' ? Number(event[field]) : event[field];
      if (!Number.isFinite(amount) || amount <= 0) throw new TypeError('commerce amount must be positive');
      const unit = event.amountUnit ?? options.amountUnit;
      if (unit === 'major') return round(amount);
      if (unit === 'minor') {
        if (!Number.isSafeInteger(amount)) throw new TypeError('minor-unit amount must be an integer');
        return round(amount / divisorFor(currency, options));
      }
      throw new TypeError('commerce amount unit is required or unsupported');
    }
  }
  throw new TypeError('commerce event amount is required');
}

function checkReceiptEnvelope(event, options) {
  if (event.amountMinor === undefined || event.amountMinor === null) return false;
  const expectedVersion = options.receiptVersion ?? 1;
  if (event.version !== expectedVersion) throw new TypeError(`unsupported receipt version: ${event.version}`);
  if (!Number.isSafeInteger(event.sourceRevision) || event.sourceRevision < 0) throw new TypeError('sourceRevision must be a non-negative safe integer');
  if (!Number.isSafeInteger(event.worldMs) || event.worldMs < 0) throw new TypeError('worldMs must be a non-negative safe integer');
  normaliseText(event.eventId, 'eventId', { maxLength: 256 });
  normaliseText(event.requestId, 'requestId', { maxLength: 256 });
  for (const field of ['payer', 'payee']) {
    if (typeof event[field] !== 'string' || !event[field].trim() || event[field].length > 256) {
      throw new TypeError(`receipt ${field} must be a non-empty string`);
    }
  }
  const status = normaliseText(event.status, 'status', { maxLength: 32 }).toLowerCase();
  const accepted = options.successStatuses ?? SUCCESS_STATUSES;
  if (!Array.isArray(accepted) || !accepted.includes(status)) throw new TypeError(`receipt status is not successful: ${status}`);
  return true;
}

function checkCommerceEnvelope(event, options) {
  if (options.legacySynthetic === true) {
    const expectedVersion = options.eventVersion ?? COMMERCE_ADAPTER_VERSION;
    if (event.version !== undefined && event.version !== expectedVersion) throw new TypeError(`unsupported commerce event version: ${event.version}`);
    if (event.sourceRevision !== undefined && (!Number.isSafeInteger(event.sourceRevision) || event.sourceRevision < 0)) {
      throw new TypeError('sourceRevision must be a non-negative safe integer');
    }
    return event.sourceRevision ?? null;
  }
  const expectedVersion = options.eventVersion ?? COMMERCE_ADAPTER_VERSION;
  if (event.version !== expectedVersion) throw new TypeError(`unsupported commerce event version: ${event.version}`);
  if (!Number.isSafeInteger(event.sourceRevision) || event.sourceRevision < 0) throw new TypeError('sourceRevision must be a non-negative safe integer');
  normaliseText(event.eventId, 'eventId', { maxLength: 256 });
  if (!Number.isSafeInteger(event.worldMs) || event.worldMs < 0) throw new TypeError('worldMs must be a non-negative safe integer');
  return event.sourceRevision;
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
 * Versioned events are the default; only isolated synthetic fixtures may opt
 * into the older shape with `legacySynthetic: true`.
 */
export function adaptCommerceEvent(event, options = {}) {
  if (!event || typeof event !== 'object' || Array.isArray(event)) throw new TypeError('commerce event must be an object');
  const isReceipt = checkReceiptEnvelope(event, options);
  if (isReceipt && !Array.isArray(options.acceptedCurrencies)) throw new TypeError('Receipt adaptation requires an explicit acceptedCurrencies list');
  if (isReceipt && (!options.minorUnitDivisors || typeof options.minorUnitDivisors !== 'object' || Array.isArray(options.minorUnitDivisors))) {
    throw new TypeError('Receipt adaptation requires explicit minorUnitDivisors');
  }
  const sourceRevision = isReceipt ? event.sourceRevision : checkCommerceEnvelope(event, options);
  const { kind } = eventType(event, options);
  const source = sourceId(event);
  const currency = currencyOf(event, options);
  const amount = amountOf(event, currency, options);
  const item = {
    eventId: `commerce-${stableDigest(`${options.namespace ?? 'xile'}:${source}`)}`,
    kind,
    amount,
    currency,
    currencyUnit: 'major',
  };
  const periodKey = checkPeriod(event.periodKey ?? options.periodKey);
  if ((isReceipt || options.legacySynthetic !== true) && !periodKey) throw new TypeError('commerce periodKey is required');
  const worldMs = checkWorldMs(event.worldMs);
  const industry = optionalIdentifier(event.industry, 'industry');
  const enterpriseId = optionalIdentifier(event.enterpriseId, 'enterpriseId');
  const region = optionalIdentifier(event.region, 'region');
  if (periodKey) item.periodKey = periodKey;
  if (worldMs !== null) item.worldMs = worldMs;
  if (sourceRevision !== null) item.sourceRevision = sourceRevision;
  if (industry) item.industry = industry;
  if (enterpriseId) item.enterpriseId = enterpriseId;
  if (region) item.region = region;
  return Object.freeze(item);
}

/**
 * Validate a sanitized LIFE workforce aggregate. The current LIFE view exposes
 * firm roster/worker counts but no period payroll total; callers must supply a
 * versioned aggregate with an explicit payroll unit instead of inferring wages
 * from wallet balances, identities, or a per-shift job schedule.
 */
export function adaptLifeWorkforceAggregate(source, options = {}) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) throw new TypeError('LIFE workforce aggregate is required');
  if (source.schema !== LIFE_WORKFORCE_SCHEMA || source.version !== 1) throw new TypeError('unsupported LIFE workforce schema');
  const periodKey = checkPeriod(source.periodKey);
  if (!periodKey) throw new TypeError('LIFE workforce periodKey is required');
  const sourceRevision = source.sourceRevision;
  if (!Number.isSafeInteger(sourceRevision) || sourceRevision < 0) throw new TypeError('sourceRevision must be a non-negative safe integer');
  const worldMs = checkWorldMs(source.worldMs);
  if (worldMs === null) throw new TypeError('LIFE workforce worldMs is required');
  const eventId = normaliseText(source.eventId, 'eventId', { maxLength: 128 });
  const currency = currencyOf(source, options);
  const currencyUnit = normaliseText(source.currencyUnit, 'currencyUnit', { maxLength: 32 });
  if (currencyUnit !== 'major') throw new TypeError(`unsupported LIFE payroll unit: ${currencyUnit}`);
  const laborForce = source.laborForce;
  const employed = source.employed;
  if (!Number.isSafeInteger(laborForce) || laborForce < 0 || !Number.isSafeInteger(employed) || employed < 0 || employed > laborForce) {
    throw new TypeError('LIFE workforce counts must be non-negative and employed cannot exceed laborForce');
  }
  const payroll = source.payroll;
  if (!Number.isFinite(payroll) || payroll < 0) throw new TypeError('LIFE payroll must be a non-negative amount');
  const rows = source.byIndustry ?? [];
  if (!Array.isArray(rows)) throw new TypeError('LIFE industry workforce rows must be an array');
  const seenIndustries = new Set();
  const industries = rows.map(row => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw new TypeError('invalid LIFE industry workforce row');
    const industry = optionalIdentifier(row.industry, 'industry');
    if (!industry) throw new TypeError('LIFE industry id is required');
    if (seenIndustries.has(industry)) throw new TypeError(`duplicate LIFE industry workforce row: ${industry}`);
    seenIndustries.add(industry);
    if (!Number.isSafeInteger(row.employed) || row.employed < 0 || !Number.isFinite(row.payroll) || row.payroll < 0) {
      throw new TypeError('LIFE industry employment/payroll values are invalid');
    }
    return Object.freeze({ industry, employed: row.employed, payroll: round(row.payroll),
      averageWage: row.employed ? round(row.payroll / row.employed) : 0 });
  }).sort((a, b) => a.industry.localeCompare(b.industry));
  if (industries.reduce((total, row) => total + row.employed, 0) > employed ||
      industries.reduce((total, row) => total + row.payroll, 0) > payroll + 1e-6) {
    throw new TypeError('LIFE industry subtotals exceed workforce totals');
  }
  const byIndustryComplete = source.byIndustryComplete === true;
  if (byIndustryComplete && (industries.reduce((total, row) => total + row.employed, 0) !== employed ||
      Math.abs(industries.reduce((total, row) => total + row.payroll, 0) - payroll) > 1e-6)) {
    throw new TypeError('complete LIFE industry rows must reconcile to workforce employment and payroll');
  }
  return Object.freeze({ schema: LIFE_WORKFORCE_SCHEMA, version: 1, eventId, sourceRevision, worldMs, periodKey,
    currency, currencyUnit, laborForce, employed, unemployment: laborForce - employed,
    payroll: round(payroll), averageWage: employed ? round(payroll / employed) : 0, byIndustryComplete,
    byIndustry: Object.freeze(industries) });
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
