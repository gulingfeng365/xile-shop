/**
 * Historical snapshots and development reports for the isolated city lab.
 *
 * Every milestone in a report comes from the city's persisted event stream.
 * This module does not invent news, buildings, owners, or economic changes.
 * Snapshots use a compact representation so long simulations do not repeat
 * the immutable road and plot catalogue in every saved point.
 */

import {
  SCHEMA as CITY_SCHEMA,
  restoreCity,
  serializeCity,
  validateCity
} from './city-lab-engine.mjs';

export const HISTORY_SCHEMA = 'xile-city-history-v1';
export const REPORT_SCHEMA = 'xile-city-development-report-v1';
export const SNAPSHOT_FORMAT = 'compact-v2';
export const DEFAULT_MAX_SNAPSHOTS = 256;

const clone = value => typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
const integer = value => Number.isSafeInteger(value);
const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function snapshotState(state) {
  const city = restoreCity(state);
  return clone(city);
}

function staticCatalog(state) {
  return { roads: clone(state.roads), plots: clone(state.plots) };
}

function plotChanges(basePlots, currentPlots) {
  if (basePlots.length !== currentPlots.length) throw new Error('city plot catalogue changed length');
  const changes = [];
  currentPlots.forEach((plot, index) => {
    const base = basePlots[index];
    if (!base || base.plotId !== plot.plotId) throw new Error('city plot catalogue changed identity');
    const fields = [plot.developmentState ?? null, plot.reservedByProjectId ?? null, plot.ownerId ?? null];
    const original = [base.developmentState ?? null, base.reservedByProjectId ?? null, base.ownerId ?? null];
    if (!sameJson(fields, original)) changes.push([index, ...fields]);
  });
  return changes;
}

function compactState(city, history) {
  const base = history.catalog;
  const state = snapshotState(city);
  return {
    schema: state.schema,
    schemaVersion: state.schemaVersion,
    cityId: state.cityId,
    seed: state.seed,
    scope: state.scope,
    region: state.region,
    lastWorldMs: state.lastWorldMs,
    metrics: state.metrics,
    buildings: state.buildings,
    projects: state.projects,
    requests: state.requests,
    eventSequence: state.eventSequence || 0,
    // Roads are immutable in the current engine. Keep an override slot for
    // future road expansion without changing the snapshot contract.
    roads: sameJson(base.roads, state.roads) ? null : state.roads,
    plotChanges: plotChanges(base.plots, state.plots)
  };
}

function materializeSnapshot(history, snapshot) {
  if (!snapshot || snapshot.stateFormat !== SNAPSHOT_FORMAT) return clone(snapshot?.state);
  const compact = snapshot.payload || snapshot.state;
  const catalog = history.catalog;
  if (!catalog?.roads || !catalog?.plots) throw new Error('compact history is missing its city catalogue');
  const plots = clone(catalog.plots);
  for (const change of compact.plotChanges || []) {
    const [index, developmentState, reservedByProjectId, ownerId] = change;
    if (!plots[index]) throw new Error(`compact history references unknown plot index ${index}`);
    plots[index] = { ...plots[index], developmentState, reservedByProjectId, ownerId };
  }
  const events = (history.events || []).filter(event => event.sequence <= compact.eventSequence).map(clone);
  return {
    schema: CITY_SCHEMA,
    schemaVersion: compact.schemaVersion,
    cityId: compact.cityId,
    seed: compact.seed,
    scope: compact.scope || 'urban-core',
    region: compact.region || null,
    lastWorldMs: compact.lastWorldMs,
    roads: clone(compact.roads || catalog.roads),
    plots,
    buildings: clone(compact.buildings),
    projects: clone(compact.projects),
    requests: clone(compact.requests),
    events,
    eventSequence: compact.eventSequence,
    metrics: clone(compact.metrics)
  };
}

function ensureCatalog(history) {
  if (history.catalog?.roads && history.catalog?.plots) return history;
  const first = history.snapshots?.[0];
  const firstState = first?.stateFormat === SNAPSHOT_FORMAT ? null : first?.state;
  if (firstState?.roads && firstState?.plots) history.catalog = staticCatalog(firstState);
  return history;
}

function attachStateViews(history) {
  for (const snapshot of history.snapshots || []) {
    if (snapshot.stateFormat !== SNAPSHOT_FORMAT || Object.prototype.hasOwnProperty.call(snapshot, 'state')) continue;
    Object.defineProperty(snapshot, 'state', {
      configurable: true,
      enumerable: false,
      get: () => materializeSnapshot(history, snapshot)
    });
  }
  return history;
}

function assertHistoryHeader(history) {
  if (!history || history.schema !== HISTORY_SCHEMA || history.schemaVersion !== 1 || !history.cityId || !history.seed) throw new Error('invalid city history header');
  if (!integer(history.maxSnapshots) || history.maxSnapshots < 2 || history.maxSnapshots > 4096) throw new Error('invalid city history capacity');
  if (!Array.isArray(history.snapshots) || !Array.isArray(history.events) || !history.catalog?.roads || !history.catalog?.plots) throw new Error('invalid city history collections');
  return history;
}

function assertHistory(history) {
  const result = validateHistory(history);
  if (!result.ok) throw new Error(`invalid city history: ${result.errors.join(',')}`);
  return history;
}

function snapshotMetadata(history, snapshot) {
  const state = materializeSnapshot(history, snapshot);
  return {
    snapshotId: snapshot.snapshotId,
    sequence: snapshot.sequence,
    worldMs: snapshot.worldMs,
    reason: snapshot.reason,
    eventSequence: snapshot.eventSequence,
    metrics: clone(state.metrics),
    plotCount: state.plots.length,
    buildingCount: state.buildings.length,
    projectCount: state.projects.length
  };
}

export function createHistory(cityState, options = {}) {
  const state = restoreCity(cityState);
  const maxSnapshots = options.maxSnapshots ?? DEFAULT_MAX_SNAPSHOTS;
  if (!integer(maxSnapshots) || maxSnapshots < 2 || maxSnapshots > 4096) throw new RangeError('maxSnapshots must be between 2 and 4096');
  const history = {
    schema: HISTORY_SCHEMA,
    schemaVersion: 1,
    cityId: state.cityId,
    seed: state.seed,
    maxSnapshots,
    snapshotSequence: 0,
    lastEventSequence: 0,
    catalog: staticCatalog(state),
    snapshots: [],
    events: []
  };
  return recordSnapshot(history, state, { reason: 'city-created' }).history;
}

export function recordSnapshot(inputHistory, cityState, options = {}) {
  const history = attachStateViews(ensureCatalog(clone(inputHistory)));
  assertHistoryHeader(history);
  const state = restoreCity(cityState);
  if (state.cityId !== history.cityId || state.seed !== history.seed) throw new Error('history and city identity do not match');
  const reason = typeof options.reason === 'string' && options.reason.trim() ? options.reason.trim() : 'settled';
  const force = options.force === true;
  const previous = history.snapshots.at(-1);
  const unchanged = previous && previous.worldMs === state.lastWorldMs && previous.eventSequence === (state.eventSequence || 0);
  const knownEventIds = new Set(history.events.map(event => event.eventId));
  const newEvents = state.events.filter(event => !knownEventIds.has(event.eventId));
  history.events.push(...clone(newEvents));
  history.events.sort((a, b) => a.worldMs - b.worldMs || a.sequence - b.sequence);
  history.lastEventSequence = Math.max(history.lastEventSequence, state.eventSequence || 0);
  if (unchanged && !force) return { history, recorded: false, snapshot: materializeSnapshot(history, previous) };
  if (previous && state.lastWorldMs < previous.worldMs) throw new RangeError('historical snapshots must be monotone in world time');
  const sequence = history.snapshotSequence + 1;
  history.snapshotSequence = sequence;
  const stored = {
    snapshotId: `snapshot-${String(sequence).padStart(5, '0')}`,
    sequence,
    worldMs: state.lastWorldMs,
    reason,
    eventSequence: state.eventSequence || 0,
    stateFormat: SNAPSHOT_FORMAT,
    payload: compactState(state, history)
  };
  history.snapshots.push(stored);
  while (history.snapshots.length > history.maxSnapshots) history.snapshots.shift();
  attachStateViews(history);
  return { history, recorded: true, snapshot: materializeSnapshot(history, stored) };
}

export function appendHistory(inputHistory, cityState, options = {}) {
  return recordSnapshot(inputHistory, cityState, options);
}

export function listSnapshots(inputHistory) {
  const history = attachStateViews(ensureCatalog(clone(inputHistory)));
  assertHistory(history);
  return history.snapshots.map(snapshot => snapshotMetadata(history, snapshot));
}

export function snapshotAt(inputHistory, worldMs) {
  const history = attachStateViews(ensureCatalog(clone(inputHistory)));
  assertHistory(history);
  if (!integer(worldMs) || worldMs < 0) throw new RangeError('worldMs must be a non-negative integer');
  const snapshot = history.snapshots.filter(item => item.worldMs <= worldMs).at(-1);
  if (!snapshot) return null;
  return { ...clone(snapshot), state: materializeSnapshot(history, snapshot) };
}

export function restoreAt(inputHistory, worldMs) {
  const snapshot = snapshotAt(inputHistory, worldMs);
  return snapshot ? restoreCity(snapshot.state) : null;
}

// Named replay entry point for callers that present a historical map or street view.
export function replayAt(inputHistory, worldMs) {
  return restoreAt(inputHistory, worldMs);
}

export function eventsBetween(inputHistory, fromWorldMs, toWorldMs) {
  const history = attachStateViews(ensureCatalog(clone(inputHistory)));
  assertHistory(history);
  const from = fromWorldMs ?? history.snapshots[0]?.worldMs ?? 0;
  const to = toWorldMs ?? history.snapshots.at(-1)?.worldMs ?? from;
  if (!integer(from) || !integer(to) || from < 0 || to < from) throw new RangeError('invalid historical range');
  return history.events.filter(event => event.worldMs >= from && event.worldMs <= to).map(clone);
}

function nearestSnapshot(history, worldMs, direction = 'floor') {
  const snapshots = direction === 'ceil'
    ? history.snapshots.filter(snapshot => snapshot.worldMs >= worldMs)
    : history.snapshots.filter(snapshot => snapshot.worldMs <= worldMs);
  return direction === 'ceil' ? snapshots[0] : snapshots.at(-1);
}

export function developmentReport(inputHistory, options = {}) {
  const history = attachStateViews(ensureCatalog(clone(inputHistory)));
  assertHistory(history);
  const first = history.snapshots[0];
  const last = history.snapshots.at(-1);
  if (!first || !last) throw new Error('history has no snapshots');
  const fromWorldMs = options.fromWorldMs ?? first.worldMs;
  const toWorldMs = options.toWorldMs ?? last.worldMs;
  if (!integer(fromWorldMs) || !integer(toWorldMs) || fromWorldMs < 0 || toWorldMs < fromWorldMs) throw new RangeError('invalid report range');
  const startSnapshot = nearestSnapshot(history, fromWorldMs) || first;
  const endSnapshot = nearestSnapshot(history, toWorldMs) || last;
  const start = materializeSnapshot(history, startSnapshot);
  const end = materializeSnapshot(history, endSnapshot);
  const events = eventsBetween(history, fromWorldMs, toWorldMs);
  const count = type => events.filter(event => event.type === type).length;
  const stageCount = stage => events.filter(event => event.type === `project-${stage}`).length;
  const startMetrics = start.metrics;
  const endMetrics = end.metrics;
  const populationDelta = endMetrics.population - startMetrics.population;
  return {
    schema: REPORT_SCHEMA,
    schemaVersion: 1,
    cityId: history.cityId,
    seed: history.seed,
    fromWorldMs,
    toWorldMs,
    worldDays: (toWorldMs - fromWorldMs) / 86_400_000,
    sourceSnapshotIds: { start: startSnapshot.snapshotId, end: endSnapshot.snapshotId },
    eventCount: events.length,
    events,
    milestones: {
      roadsOpened: count('road-opened'),
      projectsPlanned: count('construction-planned'),
      projectsRejected: count('construction-rejected'),
      sitePreparationStarted: stageCount('site-prep'),
      structuresStarted: stageCount('structure'),
      fitoutsStarted: stageCount('fitout'),
      projectsCompleted: count('project-completed'),
      buildingsCompleted: count('building-completed'),
      buildingsInUse: count('building-in-use'),
      maintenanceEvents: count('building-maintenance')
    },
    metrics: {
      populationStart: startMetrics.population,
      populationEnd: endMetrics.population,
      populationDelta,
      housingDemandStart: startMetrics.housingDemand,
      housingDemandEnd: endMetrics.housingDemand,
      officeDemandStart: startMetrics.officeDemand,
      officeDemandEnd: endMetrics.officeDemand,
      publicBudgetStart: startMetrics.publicBudget,
      publicBudgetEnd: endMetrics.publicBudget
    }
  };
}

export function serializeHistory(history) {
  const checked = attachStateViews(ensureCatalog(clone(history)));
  assertHistory(checked);
  return JSON.stringify(checked);
}

function encodedBytes(text) {
  if (typeof TextEncoder === 'function') return new TextEncoder().encode(text).byteLength;
  return text.length * 2;
}

export function historyStorageStats(inputHistory) {
  const history = attachStateViews(ensureCatalog(clone(inputHistory)));
  assertHistory(history);
  const serialized = JSON.stringify(history);
  return {
    schema: HISTORY_SCHEMA,
    snapshots: history.snapshots.length,
    events: history.events.length,
    compactSnapshots: history.snapshots.filter(snapshot => snapshot.stateFormat === SNAPSHOT_FORMAT).length,
    maxSnapshots: history.maxSnapshots,
    serializedBytes: encodedBytes(serialized),
    averageSnapshotBytes: history.snapshots.length ? Math.round(encodedBytes(serialized) / history.snapshots.length) : 0
  };
}

export function restoreHistory(serialized) {
  const history = attachStateViews(ensureCatalog(typeof serialized === 'string' ? JSON.parse(serialized) : clone(serialized)));
  return assertHistory(history);
}

export function validateHistory(input) {
  const errors = [];
  if (!input || input.schema !== HISTORY_SCHEMA || input.schemaVersion !== 1) errors.push('schema');
  if (!input?.cityId || !input?.seed) errors.push('identity');
  if (!integer(input?.maxSnapshots) || input.maxSnapshots < 2 || input.maxSnapshots > 4096) errors.push('maxSnapshots');
  if (!Array.isArray(input?.snapshots) || !Array.isArray(input?.events)) errors.push('collections');
  if (!input?.catalog?.roads || !input?.catalog?.plots) {
    const first = input?.snapshots?.[0];
    if (!first?.state?.roads || !first?.state?.plots) errors.push('catalog');
  }
  const snapshotIds = new Set();
  let previousWorldMs = -1;
  for (const snapshot of input?.snapshots || []) {
    if (!snapshot.snapshotId || snapshotIds.has(snapshot.snapshotId)) errors.push(`snapshot-id:${snapshot.snapshotId}`);
    snapshotIds.add(snapshot.snapshotId);
    if (!integer(snapshot.worldMs) || snapshot.worldMs < previousWorldMs) errors.push(`snapshot-time:${snapshot.snapshotId}`);
    previousWorldMs = snapshot.worldMs;
    let state;
    try {
      state = snapshot.stateFormat === SNAPSHOT_FORMAT ? materializeSnapshot(input, snapshot) : snapshot.state;
    } catch {
      state = null;
    }
    const city = validateCity(state);
    if (!city.ok) errors.push(`snapshot-state:${snapshot.snapshotId}`);
    if (state?.cityId !== input.cityId || state?.seed !== input.seed) errors.push(`snapshot-identity:${snapshot.snapshotId}`);
  }
  const eventIds = new Set();
  let previousSequence = 0;
  for (const event of input?.events || []) {
    if (!event.eventId || eventIds.has(event.eventId)) errors.push(`event-id:${event.eventId}`);
    eventIds.add(event.eventId);
    if (!integer(event.worldMs) || event.worldMs < 0 || !integer(event.sequence) || event.sequence < previousSequence) errors.push(`event-order:${event.eventId}`);
    previousSequence = event.sequence;
  }
  if (input?.snapshots?.length && input.snapshotSequence < input.snapshots.at(-1).sequence) errors.push('snapshot-sequence');
  return { ok: errors.length === 0, errors };
}
