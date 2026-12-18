// Pure, data-driven NPC daily schedule model. No I/O or game interface coupling.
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
        item.endMinute > 1440 || ![item.phase, item.intent, item.location].every(v => typeof v === 'string' && v.length > 0)) {
      throw new RangeError('invalid_phase');
    }
    cursor = item.endMinute;
  }
  if (cursor !== 1440) throw new RangeError('phases_must_cover_day');
}

function normalizeProfile(profile = {}) {
  const offset = profile.timezoneOffsetMinutes ?? 0;
  if (!Number.isInteger(offset) || offset < -840 || offset > 840) throw new RangeError('invalid_timezone_offset');
  const phases = profile.phases ?? DEFAULT_PHASES;
  assertPhases(phases);
  return { timezoneOffsetMinutes: offset, phases };
}

export function getNpcSchedule(worldMs, profile = {}) {
  if (!Number.isSafeInteger(worldMs) || worldMs < 0) throw new RangeError('invalid_world_ms');
  const { timezoneOffsetMinutes, phases } = normalizeProfile(profile);
  const localMs = worldMs + timezoneOffsetMinutes * 60_000;
  const minuteOfDay = ((Math.floor(localMs / 60_000) % 1440) + 1440) % 1440;
  const dayStart = Math.floor(localMs / 86_400_000) * 86_400_000 - timezoneOffsetMinutes * 60_000;
  const current = phases.find(item => minuteOfDay >= item.startMinute && minuteOfDay < item.endMinute) ?? phases.at(-1);
  const nextLocalMinute = current.endMinute;
  const deltaMinutes = nextLocalMinute - minuteOfDay;
  return {
    phase: current.phase,
    intent: current.intent,
    location: current.location,
    minuteOfDay,
    localDay: Math.floor(localMs / 86_400_000),
    nextTransitionWorldMs: worldMs + deltaMinutes * 60_000,
    dayStartWorldMs: dayStart
  };
}
