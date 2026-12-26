/**
 * Adapter for the authoritative world-clock shape used by the city sandbox.
 * The production Worker/D1 clock can provide this snapshot without sharing
 * mutable state with the browser experiment.
 */

export const WORLD_RATE = 50;
export const WORLD_DAY_MS = 86_400_000;
export const WORLD_LOCAL_OFFSET_MS = 28_800_000;

const safe = value => Number.isSafeInteger(value) && value >= 0;

export function validateWorldClock(input) {
  if (!input || !safe(input.worldMs) || !safe(input.serverMs) || input.rate !== WORLD_RATE || !safe(input.revision) || input.revision < 1) {
    throw new TypeError('invalid unified world-clock snapshot');
  }
  const snapshot = {
    worldMs: input.worldMs,
    serverMs: input.serverMs,
    rate: input.rate,
    revision: input.revision,
    anchorWorldMs: input.anchorWorldMs,
    anchorServerMs: input.anchorServerMs,
    dayIndex: input.dayIndex,
    weekIndex: input.weekIndex
  };
  if (safe(input.anchorWorldMs) && safe(input.anchorServerMs)) {
    if (input.worldMs !== input.anchorWorldMs + (input.serverMs - input.anchorServerMs) * WORLD_RATE) throw new RangeError('world-clock anchor mismatch');
    snapshot.anchorWorldMs = input.anchorWorldMs;
    snapshot.anchorServerMs = input.anchorServerMs;
  }
  const expectedDay = Math.floor((input.worldMs + WORLD_LOCAL_OFFSET_MS) / WORLD_DAY_MS);
  if (input.dayIndex !== undefined && input.dayIndex !== expectedDay) throw new RangeError('world-clock day mismatch');
  if (input.weekIndex !== undefined && input.weekIndex !== Math.floor((expectedDay + 3) / 7)) throw new RangeError('world-clock week mismatch');
  snapshot.dayIndex = expectedDay;
  snapshot.weekIndex = Math.floor((expectedDay + 3) / 7);
  return Object.freeze(snapshot);
}

export function worldClockAtServerMs(input, serverMs) {
  const base = validateWorldClock(input);
  if (!safe(serverMs) || serverMs < base.serverMs) throw new RangeError('server clock must be monotone');
  const worldMs = base.worldMs + (serverMs - base.serverMs) * WORLD_RATE;
  return validateWorldClock({ ...base, serverMs, worldMs, dayIndex: undefined, weekIndex: undefined });
}

export function clockFromDbRow(row) {
  if (!row) throw new TypeError('world-clock row is required');
  return validateWorldClock({
    worldMs: row.world_ms,
    serverMs: row.server_ms,
    rate: row.rate,
    revision: row.revision,
    anchorWorldMs: row.anchor_world_ms,
    anchorServerMs: row.anchor_server_ms,
    dayIndex: row.day_index,
    weekIndex: row.week_index
  });
}
