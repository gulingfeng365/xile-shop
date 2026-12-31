# VISUAL-02 / VISUAL-05 weather quality contract

**Interface:** `weatherLayer(ctx, sky, t, w, h, d, quality = 'high')`

- `quality` accepts `high`, `medium`, or `low`; omitted and unknown values use `high` so existing callers retain the current output.
- `high` keeps the original deterministic rain counts (36 light, 100 heavy, 165 storm) and eight fog gradients. The existing coordinates, timing, colors, canvas transform, and draw order remain unchanged.
- `medium` draws 65% of each rain count (floored: 23, 65, 107) and five fog gradients.
- `low` draws 35% of each rain count (floored: 12, 35, 57) and three fog gradients.
- Cloud tint, weather palette, background dimming, and all gameplay state remain the same at each quality. The selector changes only the number of rain strokes and fog gradients.
- VISUAL-05 may pass the seventh argument from `city2d.js`. Existing six-argument calls continue at `high`.

Pure count and fallback checks: `node --test tools/city2d-weather-quality.test.mjs`.
