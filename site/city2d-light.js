// View-only weather and ambient lighting. Inputs are simulation time and the
// current map climate; this module deliberately has no wall-clock dependency.
const HOUR_MS = 3_600_000;
const DAY_MS = HOUR_MS * 24;
const QUALITY_FACTOR = Object.freeze({ high: 1, medium: .62, low: .34 });

function qualityName(value) {
  return QUALITY_FACTOR[value] ? value : 'high';
}

export function qualityForViewport(width, height, dpr = 1) {
  const pixels = Math.max(0, width) * Math.max(0, height) * Math.max(1, dpr) ** 2;
  if (pixels > 3_500_000) return 'low';
  if (pixels > 1_250_000) return 'medium';
  return 'high';
}

// Keep the established rain/fog cadence while tying it to the canonical
// 50x world clock. If the world is paused, worldMs stays fixed and so do drops.
export function weatherAnimationTime(worldMs, rate = 50) {
  if (!Number.isFinite(worldMs) || worldMs < 0 || !Number.isFinite(rate) || rate <= 0) return 0;
  return worldMs / rate;
}

export function lightingAt(worldMs, climate = null) {
  if (!Number.isFinite(worldMs) || worldMs < 0) return null;
  const hour = ((worldMs % DAY_MS) / HOUR_MS + 8) % 24;
  const night = hour >= 19 || hour < 6;
  const twilight = !night && (hour >= 17 || hour < 7);
  if (!night && !twilight) return { hour, phase: 'day', tint: null, alpha: 0 };

  // Small color shifts keep the Ginkgo palette readable. Climate only nudges
  // the hue; it does not alter the candidate geography or weather simulation.
  const snow = climate === 'snow';
  const tropic = climate === 'tropic';
  if (night) return {
    hour, phase: 'night',
    tint: snow ? '#60798a' : tropic ? '#68534a' : '#536579',
    alpha: snow ? .035 : .045
  };
  return {
    hour, phase: 'twilight',
    tint: snow ? '#dfa96f' : tropic ? '#f0aa63' : '#efb46d',
    alpha: .022
  };
}

export function lightingLayer(ctx, worldMs, climate, width, height, dpr = 1, quality = 'high') {
  const state = lightingAt(worldMs, climate);
  if (!state || !state.tint || qualityName(quality) === 'low') return state;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = state.alpha * (qualityName(quality) === 'medium' ? .68 : 1);
  ctx.fillStyle = state.tint;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
  return state;
}
