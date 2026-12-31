/**
 * Scheduler/worker boundary for the national simulator.
 *
 * A scheduler passes a verified xile_world_now.worldMs and a D1 binding. The
 * runner advances one closed month at a time, persists each receipt, and is
 * safe to retry after a timeout because period keys and hashes are unique.
 */
import { createNationalState, advanceNationalState } from './national.mjs';
import { periodFor, stableHash, buildReports } from './statistics.mjs';
import { readMacroState, persistMacroPeriod, persistMacroReport, readPendingMacroInputs, acknowledgeMacroInputs } from './worker-adapter.mjs';

const OFFSET = 8 * 60 * 60 * 1000;
const dayEnd = (year, month) => Date.UTC(year, month, 1) - OFFSET - 1;
function endOfPeriod(key) {
  const match = /^(\d{4})-(\d{2})$/.exec(key);
  if (!match) throw new RangeError('runner requires a monthly period');
  return dayEnd(Number(match[1]), Number(match[2]));
}
function nextMonth(key) {
  const match = /^(\d{4})-(\d{2})$/.exec(key);
  if (!match) throw new RangeError('runner requires a monthly period');
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1 + 1, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
function optionsFor(options, periodKey) {
  const period = options?.periods?.[periodKey] ?? {};
  return { ...options, ...period, periods: undefined };
}

/**
 * Advance and persist all periods that are closed at targetWorldMs.
 *
 * `initialWorldMs` is used only on first install. It should be the same
 * xile_world_now sample used to create the fictional baseline in an isolated
 * world. No player account data is read or written here.
 */
export async function runMacroScheduler(db, { targetWorldMs, initialWorldMs = targetWorldMs, startPeriod, options = {} } = {}) {
  if (!Number.isSafeInteger(targetWorldMs) || targetWorldMs < 0) throw new TypeError('targetWorldMs must be a safe integer');
  if (!Number.isSafeInteger(initialWorldMs) || initialWorldMs < 0) throw new TypeError('initialWorldMs must be a safe integer');
  if (targetWorldMs < initialWorldMs) throw new RangeError('targetWorldMs cannot precede initialWorldMs');
  const { inputDb = null, ...simulationOptions } = options ?? {};
  let stored = await readMacroState(db);
  let state;
  const receipts = [];
  if (!stored) {
    const initialPeriod = startPeriod ?? periodFor(initialWorldMs, 'month');
    // Preserve the explicit approved-district bootstrap contract on first
    // install. Without these fields a fresh scheduler would silently fall
    // back to the legacy three-region fixture even when a 296-district
    // baseline was supplied.
    state = createNationalState({ worldMs: initialWorldMs, startPeriod: initialPeriod, seed: simulationOptions.seed ?? 'xile-national-v1', regions: simulationOptions.regions, country: simulationOptions.country, territoryMode: simulationOptions.territoryMode, districtBaseline: simulationOptions.districtBaseline });
    const baselineHash = stableHash({ baseline: state.seed, periodKey: state.lastPeriodKey, worldMs: state.lastWorldMs });
    receipts.push(await persistMacroPeriod(db, { periodKey: state.lastPeriodKey, worldMs: state.lastWorldMs, stateRevision: state.revision, inputHash: baselineHash, outputHash: stableHash(state.latest), state, report: state.latest, events: [], ledger: [] }));
    state.receipts[state.lastPeriodKey] = { periodKey: state.lastPeriodKey, worldMs: state.lastWorldMs, stateRevision: state.revision, stateHash: stableHash(state.latest) };
  } else {
    state = stored.state;
  }
  const requestedLimit = simulationOptions.maxPeriodsPerRun ?? 240;
  if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 240) throw new RangeError('maxPeriodsPerRun is invalid');
  // A full approved district state is intentionally advanced one month per
  // invocation. This bounds Worker memory during offline catch-up. Callers
  // can invoke the scheduler again with the same target and idempotent D1
  // receipts will continue from the stored cursor.
  const approvedTerritoryMode = simulationOptions.territoryMode === 'approved-district' || state?.territory?.mode === 'approved-district';
  const runLimit = approvedTerritoryMode ? 1 : requestedLimit;
  let advancedPeriods = 0;
  for (;;) {
    if (advancedPeriods >= runLimit) break;
    const before = state;
    const nextPeriod = nextMonth(before.lastPeriodKey);
    const nextPeriodEnd = endOfPeriod(nextPeriod);
    const stepTarget = Math.min(targetWorldMs, nextPeriodEnd);
    const periodInput = optionsFor(simulationOptions, nextPeriod);
    const queued = inputDb ? await readPendingMacroInputs(inputDb, { beforeWorldMs: stepTarget }) : [];
    // Inputs received after a month was already closed are applied to the
    // first open period. This keeps the cursor monotone while preserving the
    // event receipt and makes late checkout delivery observable.
    const queueForPeriod = queued;
    const queueTransactions = queueForPeriod.map(({ eventId, kind, amount, industry, region, worldMs, worldTimeMissing }) => ({ eventId, kind, amount, industry, region, worldMs, worldTimeMissing: Boolean(worldTimeMissing) }));
    const result = advanceNationalState(before, stepTarget, { ...simulationOptions, ...periodInput, transactions: [...(periodInput.transactions ?? []), ...queueTransactions], maxPeriods: 1 });
    if (!result.periods.length) break;
    const receipt = result.periods[0];
    state = result.state;
    advancedPeriods += 1;
    const inputHash = stableHash({ periodKey: receipt.periodKey, input: periodInput, queuedTransactions: queueTransactions });
    const events = state.events.filter(event => event.periodKey === receipt.periodKey).map(event => ({ eventId: `${receipt.periodKey}:${event.type}`, kind: event.type, payload: event }));
    const ledger = state.fiscal.ledger.filter(entry => entry.periodKey === receipt.periodKey);
    receipts.push(await persistMacroPeriod(db, { periodKey: receipt.periodKey, worldMs: receipt.worldMs, stateRevision: state.revision, inputHash, outputHash: receipt.stateHash, state, report: state.latest, events, ledger }));
    if (inputDb && queueForPeriod.length) await acknowledgeMacroInputs(inputDb, queueForPeriod.map((event) => event.eventId), receipt.periodKey);
    // Aggregate reports are historical rows only. They never move the current
    // monthly state cursor, so monthly retries remain safe.
    const month = /-(\d{2})$/.exec(receipt.periodKey)?.[1];
    if (month && ['03', '06', '09', '12'].includes(month) && state.history.length >= 3) {
      const quarter = buildReports(state.history.map(row => row.state), { frequency: 'quarter' }).at(-1);
      if (quarter) await persistMacroReport(db, { periodKey: quarter.periodKey, frequency: 'quarter', worldMs: quarter.worldMs, stateRevision: state.revision, stateHash: stableHash(quarter), report: quarter });
    }
    if (month === '12' && state.history.length >= 12) {
      const year = buildReports(state.history.map(row => row.state), { frequency: 'year' }).at(-1);
      if (year) await persistMacroReport(db, { periodKey: year.periodKey, frequency: 'year', worldMs: year.worldMs, stateRevision: state.revision, stateHash: stableHash(year), report: year });
    }
  }
  return { state, receipts, periodKey: state.lastPeriodKey, worldMs: state.lastWorldMs, advancedPeriods, limited: advancedPeriods >= runLimit };
}

export { endOfPeriod };
