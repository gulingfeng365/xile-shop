// Strict inter-team Clock projection. Legacy callers of readClock are unchanged.
export function projectSharedClock(clock) {
  const int = value => Number.isSafeInteger(value) && value >= 0;
  if (!clock || !int(clock.worldMs) || typeof clock.paused !== 'boolean' ||
      !(clock.paused ? clock.rate === 0 || clock.rate === 50 : clock.rate === 50)) {
    return Object.freeze({ok:false,code:'clock-invalid'});
  }
  if (clock.revision == null) return Object.freeze({ok:false,code:'clock-revision-unavailable'});
  if (!int(clock.revision)) return Object.freeze({ok:false,code:'clock-invalid'});
  return Object.freeze({
    ok:true,
    clock:Object.freeze({
      worldMs:clock.worldMs, paused:clock.paused,
      rate:clock.paused ? 0 : 50, revision:clock.revision
    })
  });
}

