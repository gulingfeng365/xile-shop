/**
 * Isolated land and property adapter for the city simulation.
 *
 * This module records rights, prices, leases and construction proposals. It
 * deliberately does not keep a player balance or a second money ledger. A
 * formal account or treasury adapter supplies the requested budget and owns
 * the eventual debit.
 */

export const PROPERTY_SCHEMA = 'xile-property-simulation-v1';
export const WORLD_DAY_MS = 86_400_000;
const clone = value => typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
const integer = value => Number.isSafeInteger(value);
const finite = value => Number.isFinite(value);
const VALID_STATUSES = new Set(['available', 'owned', 'leased', 'reserved']);
const VALID_USES = new Set(['residential', 'retail', 'office', 'education', 'healthcare', 'industrial', 'civic']);

function requireRequestId(input) {
  const requestId = typeof input?.requestId === 'string' ? input.requestId.trim() : '';
  if (!requestId) throw new TypeError('requestId is required for idempotent property operations');
  return requestId;
}

function requireWorldMs(input, lastWorldMs) {
  if (!integer(input?.worldMs) || input.worldMs < 0) throw new TypeError('worldMs must be a non-negative integer');
  if (input.worldMs < lastWorldMs) throw new RangeError('property time cannot precede the saved city clock');
  return input.worldMs;
}

function appendEvent(state, type, worldMs, details = {}) {
  const sequence = (state.eventSequence || 0) + 1;
  state.eventSequence = sequence;
  state.events.push({ eventId: `property-event-${String(sequence).padStart(5, '0')}`, sequence, type, worldMs, ...details });
}

function findProperty(state, plotId) {
  return state.properties.find(property => property.plotId === plotId);
}

function findRequest(state, requestId) {
  return state.requests[requestId] || null;
}

export function estimatePropertyValue(plot, cityState = {}) {
  if (!plot?.bounds || !finite(plot.area) || plot.area <= 0) throw new TypeError('plot with area is required');
  const landValue = finite(plot.landValue) ? plot.landValue : 0;
  const demand = Math.max(0, Math.min(0.95, Math.max(cityState.metrics?.housingDemand || 0, cityState.metrics?.officeDemand || 0)));
  const accessFactor = plot.accessRoadId === 'road-ginkgo' ? 1.16 : plot.accessRoadId?.includes('lane') ? 1.04 : 1;
  const demandFactor = 1 + demand * .2;
  return Math.max(1, Math.round(landValue * plot.area * accessFactor * demandFactor));
}

export function estimateMonthlyRent(value, use = 'residential') {
  if (!integer(value) || value < 1) throw new RangeError('value must be a positive integer');
  const rate = use === 'retail' ? .007 : use === 'office' ? .006 : .005;
  return Math.max(1, Math.round(value * rate));
}

export function createPropertyRegistry(cityState, options = {}) {
  if (!cityState?.cityId || !Array.isArray(cityState.plots)) throw new TypeError('city state with cityId and plots is required');
  const worldMs = integer(options.worldMs) ? options.worldMs : cityState.lastWorldMs || 0;
  if (worldMs < 0) throw new RangeError('worldMs must be non-negative');
  const properties = cityState.plots.map((plot, index) => {
    const value = estimatePropertyValue(plot, cityState);
    return {
      propertyId: `property-${cityState.cityId}-${String(index + 1).padStart(3, '0')}`,
      assetRef: `property://${cityState.cityId}/${plot.plotId}`,
      cityId: cityState.cityId,
      plotId: plot.plotId,
      landUse: plot.landUse,
      zoning: plot.zoning,
      area: plot.area,
      status: plot.developmentState === 'available' ? 'available' : 'owned',
      ownerId: plot.ownerId || (plot.developmentState === 'available' ? null : 'city-holdings'),
      assessedValue: value,
      askingPrice: value,
      monthlyRent: estimateMonthlyRent(value, plot.landUse),
      assessedWorldMs: worldMs,
      lease: null,
      projectRef: null
    };
  });
  const state = {
    schema: PROPERTY_SCHEMA,
    schemaVersion: 1,
    cityId: cityState.cityId,
    seed: cityState.seed || null,
    lastWorldMs: worldMs,
    properties,
    requests: {},
    events: [],
    eventSequence: 0
  };
  appendEvent(state, 'property-registry-created', worldMs, { cityId: state.cityId, propertyCount: properties.length });
  return state;
}

export function settlePropertyRegistry(inputRegistry, cityState, worldMs = cityState?.lastWorldMs) {
  const state = clone(inputRegistry);
  if (!cityState?.cityId || cityState.cityId !== state.cityId) throw new Error('property and city identity do not match');
  const settledAt = requireWorldMs({ worldMs }, state.lastWorldMs);
  if (settledAt === state.lastWorldMs) return { state, advanced: false };
  cityState.plots.forEach(plot => {
    const property = findProperty(state, plot.plotId);
    if (!property) return;
    const value = estimatePropertyValue(plot, cityState);
    property.assessedValue = value;
    property.askingPrice = value;
    property.monthlyRent = estimateMonthlyRent(value, property.landUse);
    property.assessedWorldMs = settledAt;
  });
  state.lastWorldMs = settledAt;
  appendEvent(state, 'property-market-settled', settledAt, { propertyCount: state.properties.length });
  return { state, advanced: true };
}

function reject(state, requestId, worldMs, reason, type) {
  state.requests[requestId] = { requestId, type, accepted: false, reason, worldMs };
  appendEvent(state, `${type}-rejected`, worldMs, { requestId, reason });
  return { state, accepted: false, replayed: false, reason };
}

export function purchaseLand(inputRegistry, input = {}) {
  const state = clone(inputRegistry);
  const requestId = requireRequestId(input);
  const prior = findRequest(state, requestId);
  if (prior) return { state, accepted: prior.accepted, replayed: true, property: findProperty(state, prior.plotId), request: prior };
  const worldMs = requireWorldMs(input, state.lastWorldMs);
  const property = findProperty(state, input.plotId);
  if (!property) return reject(state, requestId, worldMs, 'plot-unavailable', 'land-purchase');
  if (property.landUse === 'park') return reject(state, requestId, worldMs, 'public-open-space', 'land-purchase');
  if (property.status !== 'available' || property.ownerId) return reject(state, requestId, worldMs, 'property-already-owned', 'land-purchase');
  const budget = input.budget;
  if (!integer(budget) || budget < property.askingPrice) return reject(state, requestId, worldMs, 'budget-insufficient', 'land-purchase');
  const buyerId = typeof input.buyerId === 'string' ? input.buyerId.trim() : '';
  if (!buyerId) throw new TypeError('buyerId is required');
  property.status = 'owned';
  property.ownerId = buyerId;
  property.purchaseWorldMs = worldMs;
  const request = { requestId, type: 'land-purchase', accepted: true, plotId: property.plotId, propertyId: property.propertyId, buyerId, amount: property.askingPrice, worldMs };
  state.requests[requestId] = request;
  appendEvent(state, 'land-purchased', worldMs, { requestId, propertyId: property.propertyId, plotId: property.plotId, ownerId: buyerId, amount: property.askingPrice, assetRef: property.assetRef });
  state.lastWorldMs = Math.max(state.lastWorldMs, worldMs);
  return { state, accepted: true, replayed: false, property: clone(property), request };
}

export function leaseProperty(inputRegistry, input = {}) {
  const state = clone(inputRegistry);
  const requestId = requireRequestId(input);
  const prior = findRequest(state, requestId);
  if (prior) return { state, accepted: prior.accepted, replayed: true, property: findProperty(state, prior.plotId), request: prior };
  const worldMs = requireWorldMs(input, state.lastWorldMs);
  const property = findProperty(state, input.plotId);
  if (!property) return reject(state, requestId, worldMs, 'plot-unavailable', 'property-lease');
  if (property.landUse === 'park') return reject(state, requestId, worldMs, 'public-open-space', 'property-lease');
  if (property.lease && property.lease.endWorldMs > worldMs) return reject(state, requestId, worldMs, 'lease-already-active', 'property-lease');
  const tenantId = typeof input.tenantId === 'string' ? input.tenantId.trim() : '';
  if (!tenantId) throw new TypeError('tenantId is required');
  const durationDays = input.durationWorldDays;
  if (!integer(durationDays) || durationDays < 1 || durationDays > 3650) throw new RangeError('durationWorldDays must be between 1 and 3650');
  const budget = input.budget;
  if (!integer(budget) || budget < property.monthlyRent) return reject(state, requestId, worldMs, 'budget-insufficient', 'property-lease');
  property.status = 'leased';
  property.lease = { tenantId, startWorldMs: worldMs, endWorldMs: worldMs + durationDays * WORLD_DAY_MS, monthlyRent: property.monthlyRent, developmentAllowed: input.developmentAllowed === true };
  const request = { requestId, type: 'property-lease', accepted: true, plotId: property.plotId, propertyId: property.propertyId, tenantId, amount: property.monthlyRent, worldMs, endWorldMs: property.lease.endWorldMs };
  state.requests[requestId] = request;
  appendEvent(state, 'property-leased', worldMs, { requestId, propertyId: property.propertyId, plotId: property.plotId, tenantId, amount: property.monthlyRent, endWorldMs: property.lease.endWorldMs, assetRef: property.assetRef });
  state.lastWorldMs = Math.max(state.lastWorldMs, worldMs);
  return { state, accepted: true, replayed: false, property: clone(property), request };
}

export function endLease(inputRegistry, input = {}) {
  const state = clone(inputRegistry);
  const requestId = requireRequestId(input);
  const prior = findRequest(state, requestId);
  if (prior) return { state, accepted: prior.accepted, replayed: true, property: findProperty(state, prior.plotId), request: prior };
  const worldMs = requireWorldMs(input, state.lastWorldMs);
  const property = findProperty(state, input.plotId);
  if (!property || !property.lease) return reject(state, requestId, worldMs, 'lease-not-found', 'lease-end');
  if (input.tenantId && property.lease.tenantId !== input.tenantId) return reject(state, requestId, worldMs, 'tenant-mismatch', 'lease-end');
  const ended = property.lease;
  property.lease = null;
  property.status = property.ownerId ? 'owned' : 'available';
  const request = { requestId, type: 'lease-end', accepted: true, plotId: property.plotId, propertyId: property.propertyId, worldMs };
  state.requests[requestId] = request;
  appendEvent(state, 'property-lease-ended', worldMs, { requestId, propertyId: property.propertyId, plotId: property.plotId, tenantId: ended.tenantId, assetRef: property.assetRef });
  state.lastWorldMs = Math.max(state.lastWorldMs, worldMs);
  return { state, accepted: true, replayed: false, property: clone(property), request };
}

export function authorizeConstruction(inputRegistry, cityState, input = {}) {
  const state = clone(inputRegistry);
  if (!cityState?.cityId || cityState.cityId !== state.cityId) throw new Error('property and city identity do not match');
  const requestId = requireRequestId(input);
  const prior = findRequest(state, requestId);
  if (prior) return { state, accepted: prior.accepted, replayed: true, proposal: prior.proposal || null, request: prior };
  const worldMs = requireWorldMs(input, state.lastWorldMs);
  const property = findProperty(state, input.plotId);
  const plot = cityState.plots.find(item => item.plotId === input.plotId);
  if (!property || !plot) return reject(state, requestId, worldMs, 'plot-unavailable', 'construction-authorization');
  const developerId = typeof input.developerId === 'string' ? input.developerId.trim() : '';
  if (!developerId) throw new TypeError('developerId is required');
  const ownerOrTenant = property.ownerId === developerId || property.lease?.tenantId === developerId && property.lease.developmentAllowed;
  if (!ownerOrTenant) return reject(state, requestId, worldMs, 'developer-has-no-property-right', 'construction-authorization');
  const use = VALID_USES.has(input.use) ? input.use : null;
  if (!use || use === 'park' || plot.landUse !== use) return reject(state, requestId, worldMs, 'land-use-mismatch', 'construction-authorization');
  const floors = input.floors;
  if (!integer(floors) || floors < 1 || floors > 80) throw new RangeError('floors must be between 1 and 80');
  const estimatedCost = Math.round(plot.area * floors * (use === 'office' ? 720 : 560));
  if (!integer(input.budget) || input.budget < estimatedCost) return reject(state, requestId, worldMs, 'budget-insufficient', 'construction-authorization');
  const proposal = { proposalId: `proposal-${state.cityId}-${String(state.eventSequence + 1).padStart(5, '0')}`, requestId, propertyId: property.propertyId, assetRef: property.assetRef, plotId: plot.plotId, developerId, ownerId: property.ownerId, use, floors, estimatedCost, worldMs, handoff: 'macro-city-engine' };
  property.status = 'reserved';
  property.projectRef = proposal.proposalId;
  const request = { requestId, type: 'construction-authorization', accepted: true, plotId: plot.plotId, propertyId: property.propertyId, proposal, worldMs };
  state.requests[requestId] = request;
  appendEvent(state, 'construction-authorized', worldMs, { requestId, proposalId: proposal.proposalId, propertyId: property.propertyId, plotId: plot.plotId, developerId, use, estimatedCost, assetRef: property.assetRef });
  state.lastWorldMs = Math.max(state.lastWorldMs, worldMs);
  return { state, accepted: true, replayed: false, proposal, request };
}

export function validatePropertyRegistry(input) {
  const errors = [];
  if (!input || input.schema !== PROPERTY_SCHEMA || input.schemaVersion !== 1) errors.push('schema');
  if (!input?.cityId || !Array.isArray(input?.properties) || !Array.isArray(input?.events)) errors.push('identity-or-collections');
  if (!integer(input?.lastWorldMs) || input.lastWorldMs < 0) errors.push('lastWorldMs');
  const ids = new Set();
  const plots = new Set();
  for (const property of input?.properties || []) {
    if (!property.propertyId || ids.has(property.propertyId)) errors.push(`property-id:${property.propertyId}`);
    if (!property.plotId || plots.has(property.plotId)) errors.push(`plot-id:${property.plotId}`);
    ids.add(property.propertyId); plots.add(property.plotId);
    if (!VALID_STATUSES.has(property.status)) errors.push(`status:${property.propertyId}`);
    if (!integer(property.assessedValue) || property.assessedValue < 1 || !integer(property.monthlyRent) || property.monthlyRent < 1) errors.push(`valuation:${property.propertyId}`);
    if (property.status === 'leased' && (!property.lease || property.lease.endWorldMs <= property.lease.startWorldMs)) errors.push(`lease:${property.propertyId}`);
    if (property.status === 'reserved' && !property.projectRef) errors.push(`project-ref:${property.propertyId}`);
  }
  return { ok: errors.length === 0, errors };
}

export function serializePropertyRegistry(state) {
  const result = validatePropertyRegistry(state);
  if (!result.ok) throw new Error(`invalid property registry: ${result.errors.join(',')}`);
  return JSON.stringify(state);
}

export function restorePropertyRegistry(serialized) {
  const state = typeof serialized === 'string' ? JSON.parse(serialized) : clone(serialized);
  const result = validatePropertyRegistry(state);
  if (!result.ok) throw new Error(`invalid property registry: ${result.errors.join(',')}`);
  return state;
}
