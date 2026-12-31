// Pure, data-driven NPC daily schedule model. No I/O or game interface coupling.
const MINUTE_MS = 60_000;
const DAY_MS = 1440 * MINUTE_MS;
const DEFAULT_PHASES = Object.freeze([
  { startMinute: 0, endMinute: 360, phase: 'sleep', intent: 'rest', location: 'home' },
  { startMinute: 360, endMinute: 540, phase: 'commute', intent: 'travel_to_work', location: 'street' },
  { startMinute: 540, endMinute: 720, phase: 'work', intent: 'serve_customers', location: 'workplace' },
  { startMinute: 720, endMinute: 840, phase: 'lunch', intent: 'eat', location: 'workplace' },
  { startMinute: 840, endMinute: 1080, phase: 'work', intent: 'serve_customers', location: 'workplace' },
  { startMinute: 1080, endMinute: 1260, phase: 'leisure', intent: 'socialize', location: 'neighborhood' },
  { startMinute: 1260, endMinute: 1440, phase: 'home', intent: 'wind_down', location: 'home' }
]);

function assertPhases(phases) {
  if (!Array.isArray(phases) || phases.length === 0) throw new TypeError('invalid_phases');
  let cursor = 0;
  for (const item of phases) {
    if (!item || !Number.isInteger(item.startMinute) || !Number.isInteger(item.endMinute) ||
        item.startMinute !== cursor || item.endMinute <= item.startMinute ||
        item.endMinute > 1440 || ![item.phase, item.intent, item.location].every(v => typeof v === 'string' && v.trim().length > 0)) {
      throw new RangeError('invalid_phase');
    }
    cursor = item.endMinute;
  }
  if (cursor !== 1440) throw new RangeError('phases_must_cover_day');
}

function normalizeProfile(profile = {}) {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) throw new TypeError('invalid_profile');
  const { timezoneOffsetMinutes: offset = 0, phases = DEFAULT_PHASES } = profile;
  if (!Number.isInteger(offset) || offset < -840 || offset > 840) throw new RangeError('invalid_timezone_offset');
  assertPhases(phases);
  return { timezoneOffsetMinutes: offset, phases };
}

export function getNpcSchedule(worldMs, profile = {}) {
  if (!Number.isSafeInteger(worldMs) || worldMs < 0) throw new RangeError('invalid_world_ms');
  const { timezoneOffsetMinutes, phases } = normalizeProfile(profile);
  // Shift the within-day remainder so offsets cannot overflow a late timestamp.
  const shifted = worldMs % DAY_MS + timezoneOffsetMinutes * MINUTE_MS;
  const elapsed = (shifted + DAY_MS) % DAY_MS;
  const minuteOfDay = Math.floor(elapsed / MINUTE_MS);
  const dayStart = worldMs - elapsed;
  const current = phases.find(item => minuteOfDay < item.endMinute);
  // The boundary belongs to the next phase, even 1 ms before midnight.
  const nextTransitionWorldMs = dayStart + current.endMinute * MINUTE_MS;
  if (!Number.isSafeInteger(nextTransitionWorldMs)) throw new RangeError('transition_out_of_range');
  return {
    phase: current.phase,
    intent: current.intent,
    location: current.location,
    minuteOfDay,
    localDay: Math.floor(worldMs / DAY_MS) + Math.floor(shifted / DAY_MS),
    nextTransitionWorldMs,
    dayStartWorldMs: dayStart
  };
}
