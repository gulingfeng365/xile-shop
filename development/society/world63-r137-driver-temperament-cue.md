# R137 driver temperament vs crosswalk, visual feedback only

`CITY_NATIONAL=1 node --test development/society/world63-r137-driver-temperament-cue.test.mjs`. 杏花商街 tile 241489994, y=8347204; actual scene classification at x=7893994 (zebra) and x=7893964 (ordinary lane). Two existing westbound ordinary traffic route IDs. Test pedestrians are static synthetic frame inputs; all measured samples are contact-free, original physical solver remains unchanged.

- h11593/9427/-1: ordinary road brake first sampled motion 298100ms; one existing displayed request appears 304100–306000ms. At the actual zebra the same driver first displays “您先过” at 297800ms.
- h11593/9429/-1: ordinary lane brake first 316200 and still in the trace at 332000; no request word. At the zebra the same driver displays “您先过” starting 317800.
- Identity here is the route-seeded anonymous driver temperament, not a claim of named citizen identity. R137 ordinary cue uses the Canvas label; existing player horn via H/button has actual audio oscillator but is not called by these NPC states.
- Existing deduplication of a single participant across signal phase or surface transitions is a separate patch/history, not a release or behavior claim of this audit. This checkpoint does not add audio, change brakes, move characters, widen collisions, or touch the official site.
