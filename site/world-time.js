/* Shared client clock for the fictional world. The server snapshot is authoritative.
 * Browser time is used only to advance a previously verified snapshot between polls. */
(() => {
  'use strict';
  if (window.XileWorldTime) return;

  const pollMs = 30_000;
  let snapshot = null;
  let anchorEpoch = 0;
  let timer = 0;
  let active = false;
  let controller = null;

  const valid = data => data && data.ok === true &&
    Number.isSafeInteger(data.worldMs) && Number.isSafeInteger(data.serverMs) &&
    Number.isFinite(data.rate) && data.rate > 0 && data.rate <= 1000;

  const state = () => {
    if (!snapshot) return null;
    const elapsed = Math.max(0, Date.now() - anchorEpoch);
    return Object.freeze({
      ...snapshot,
      worldMs: Math.round(snapshot.worldMs + elapsed * snapshot.rate),
      serverMs: Math.round(snapshot.serverMs + elapsed)
    });
  };

  const publish = () => {
    const current = state();
    if (current) window.dispatchEvent(new CustomEvent('xile:world-time', { detail: current }));
    return current;
  };

  const schedule = () => {
    clearTimeout(timer);
    if (active) timer = setTimeout(sync, pollMs);
  };

  async function sync() {
    if (!active) return null;
    controller?.abort();
    const request = new AbortController();
    controller = request;
    const timeout = setTimeout(() => request.abort(), 10_000);
    try {
      const options = { cache: 'no-store', credentials: 'omit', redirect: 'error', signal: request.signal };
      const response = await fetch('/api/world/clock', options);
      const data = response.ok ? await response.json() : null;
      if (active && request === controller && !request.signal.aborted && valid(data)) {
        snapshot = Object.freeze({
          worldMs: data.worldMs,
          serverMs: data.serverMs,
          rate: data.rate,
          offsetMinutes: Number.isFinite(data.offsetMinutes) ? data.offsetMinutes : 480,
          revision: Number.isSafeInteger(data.revision) ? data.revision : 0,
          source: 'server'
        });
        anchorEpoch = Date.now();
        publish();
      }
    } catch (_) {
      // Keep the last verified snapshot and retry. Rendering remains usable offline.
    } finally {
      clearTimeout(timeout);
      if (request === controller) {
        controller = null;
        if (active) schedule();
      }
    }
    return state();
  }

  function start() {
    if (active) return state();
    active = true;
    sync();
    return state();
  }

  function stop() {
    active = false;
    clearTimeout(timer);
    timer = 0;
    controller?.abort();
    controller = null;
  }

  function format(value) {
    const current = value || state();
    if (!current || !Number.isFinite(current.worldMs)) return '银杏路 · 世界时间同步中';
    const offset = Number.isFinite(current.offsetMinutes) ? current.offsetMinutes : 480;
    const date = new Date(current.worldMs + offset * 60_000);
    const pad = number => String(number).padStart(2, '0');
    return `${date.getUTCFullYear()}年${pad(date.getUTCMonth() + 1)}月${pad(date.getUTCDate())}日 ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
  }

  window.XileWorldTime = Object.freeze({ start, stop, sync, state, format });
})();
