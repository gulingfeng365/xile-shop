/**
 * Historical snapshots and development reports for the isolated city lab.
 *
 * Every milestone in a report comes from the city's persisted event stream.
 * This module does not invent news, buildings, owners, or economic changes.
 */

import {
  SCHEMA as CITY_SCHEMA,
  restoreCity,
  serializeCity,
  validateCity
} from './city-lab-engine.mjs';

export const HISTORY_SCHEMA = 'xile-city-history-v1';
export const REPORT_SCHEMA = 'xile-city-development-report-v1';
export const DEFAULT_MAX_SNAPSHOTS = 256;

const clone = value => JSON.parse(JSON.stringify(value));
const integer = value => Number.isSafeInteger(value);

function snapshotState(state) {
  const city = restoreCity(state);
  return JSON.parse(serializeCity(city));
}

function assertHistory(history) {
  const result = validateHistory(history);
  if (!result.ok) throw new Error(`invalid city history: ${result.errors.join(',')}`);
  return history;
}

function snapshotMetadata(snapshot) {
  const state = snapshot.state;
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
    snapshots: [],
    events: []
  };
  return recordSnapshot(history, state, { reason: 'city-created' }).history;
}

export function recordSnapshot(inputHistory, cityState, options = {}) {
  const history = clone(inputHistory);
  assertHistory(history);
  const state = restoreCity(cityState);
  if (state.cityId !== history.cityId || state.seed !== history.seed) throw new Error('history and city identity do not match');
  const reason = typeof options.reason === 'string' && options.reason.trim() ? options.reason.trim() : 'settled';
  const force = options.force === true;
  const previous = history.snapshots.at(-1);
  const unchanged = previous && previous.worldMs === state.lastWorldMs && previous.eventSequence === (state.eventSequence || 0);
  const stateCopy = snapshotState(state);
  const newEvents = state.events.filter(event => !history.events.some(record => record.eventId === event.eventId));
  history.events.push(...clone(newEvents));
  history.events.sort((a, b) => a.worldMs - b.worldMs || a.sequence - b.sequence);
  history.lastEventSequence = Math.max(history.lastEventSequence, state.eventSequence || 0);
  if (unchanged && !force) return { history, recorded: false, snapshot: previous };
  if (previous && state.lastWorldMs < previous.worldMs) throw new RangeError('historical snapshots must be monotone in world time');
  const sequence = history.snapshotSequence + 1;
  history.snapshotSequence = sequence;
  const snapshot = {
    snapshotId: `snapshot-${String(sequence).padStart(5, '0')}`,
    sequence,
    worldMs: state.lastWorldMs,
    reason,
    eventSequence: state.eventSequence || 0,
    state: stateCopy
  };
  history.snapshots.push(snapshot);
  while (history.snapshots.length > history.maxSnapshots) history.snapshots.shift();
  return { history, recorded: true, snapshot };
}

export function appendHistory(inputHistory, cityState, options = {}) {
  return recordSnapshot(inputHistory, cityState, options);
}

export function listSnapshots(inputHistory) {
  const history = assertHistory(clone(inputHistory));
  return history.snapshots.map(snapshotMetadata);
}

export function snapshotAt(inputHistory, worldMs) {
  const history = assertHistory(clone(inputHistory));
  if (!integer(worldMs) || worldMs < 0) throw new RangeError('worldMs must be a non-negative integer');
  const snapshot = history.snapshots.filter(item => item.worldMs <= worldMs).at(-1);
  return snapshot ? clone(snapshot) : null;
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
  const history = assertHistory(clone(inputHistory));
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
  const history = assertHistory(clone(inputHistory));
  const first = history.snapshots[0];
  const last = history.snapshots.at(-1);
  if (!first || !last) throw new Error('history has no snapshots');
  const fromWorldMs = options.fromWorldMs ?? first.worldMs;
  const toWorldMs = options.toWorldMs ?? last.worldMs;
  if (!integer(fromWorldMs) || !integer(toWorldMs) || fromWorldMs < 0 || toWorldMs < fromWorldMs) throw new RangeError('invalid report range');
  const start = nearestSnapshot(history, fromWorldMs) || first;
  const end = nearestSnapshot(history, toWorldMs) || last;
  const events = eventsBetween(history, fromWorldMs, toWorldMs);
  const count = type => events.filter(event => event.type === type).length;
  const stageCount = stage => events.filter(event => event.type === `project-${stage}`).length;
  const startMetrics = start.state.metrics;
  const endMetrics = end.state.metrics;
  const populationDelta = endMetrics.population - startMetrics.population;
  return {
    schema: REPORT_SCHEMA,
    schemaVersion: 1,
    cityId: history.cityId,
    seed: history.seed,
    fromWorldMs,
    toWorldMs,
    worldDays: (toWorldMs - fromWorldMs) / 86_400_000,
    sourceSnapshotIds: { start: start.snapshotId, end: end.snapshotId },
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
  const checked = assertHistory(clone(history));
  return JSON.stringify(checked);
}

export function restoreHistory(serialized) {
  const history = typeof serialized === 'string' ? JSON.parse(serialized) : clone(serialized);
  return assertHistory(history);
}

export function validateHistory(input) {
  const errors = [];
  if (!input || input.schema !== HISTORY_SCHEMA || input.schemaVersion !== 1) errors.push('schema');
  if (!input?.cityId || !input?.seed) errors.push('identity');
  if (!integer(input?.maxSnapshots) || input.maxSnapshots < 2 || input.maxSnapshots > 4096) errors.push('maxSnapshots');
  if (!Array.isArray(input?.snapshots) || !Array.isArray(input?.events)) errors.push('collections');
  const snapshotIds = new Set();
  let previousWorldMs = -1;
  for (const snapshot of input?.snapshots || []) {
    if (!snapshot.snapshotId || snapshotIds.has(snapshot.snapshotId)) errors.push(`snapshot-id:${snapshot.snapshotId}`);
    snapshotIds.add(snapshot.snapshotId);
    if (!integer(snapshot.worldMs) || snapshot.worldMs < previousWorldMs) errors.push(`snapshot-time:${snapshot.snapshotId}`);
    previousWorldMs = snapshot.worldMs;
    const city = validateCity(snapshot.state);
    if (!city.ok) errors.push(`snapshot-state:${snapshot.snapshotId}`);
    if (snapshot.state?.cityId !== input.cityId || snapshot.state?.seed !== input.seed) errors.push(`snapshot-identity:${snapshot.snapshotId}`);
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
