# R136: verify the same active railway ride after returning to the map tab

The original plain railway rider without a lease or equipment did not trigger
an immediate society read on tab visibility or BFCache return. The old
locally extrapolated clock could reach the display's terminal and request
arrival before a fresh server motion sample. That still could not grant
an arrival: the original command requires same-trip authoritative receipt.

Only for an existing server-bound dual-phase rail ride, reuse the original
coalesced society GET on foreground return. Hold the rail position separately
while the latest request is pending; a fresh visible, same-scope/generation,
same ride or exact completed receipt enables use of that response's motion
clock. The extrapolation resumes from that sample, not a stale client ETA.
An already running journey is not created or boarded again. Metro 2, T1,
normal walking and the general road clock retain the old paths.

```sh
CITY_NATIONAL=1 node --test tools/r136-rail-foreground-read.test.mjs
```

Native Node uses the real K102 route, original visibility/BFCache listener
seam and original progress-before-arrival callback, with controlled DOM/
clock/persisted-record input. Before a fresh response an already-late local
projection cannot advance; the true in-flight clock continues normally and
only the matching due response allows the existing arrival command. A prior
in-flight read, foreign scope, different ride or rejected older revision
cannot resume it. No real browser or production account/receipt was used.
