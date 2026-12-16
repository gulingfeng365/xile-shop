# CITY-05 · City2D room links

## Result

Connected a small room-address adapter to the existing City2D interior runtime. Building keys use the stable venue `plotId`, with versioned building, floor, room, and door keys. The adapter also emits the existing `plotId:floor` presence address, so classroom, clinic, person, door, and item lookups continue to use the same floor address understood by older clients. Street presence remains `street`.

| Address part | Key format | Example |
| --- | --- | --- |
| Building | `xile-city2d:v1/building/<plotId>` | `xile-city2d:v1/building/district-0-5` |
| Floor/layer | `<buildingKey>/floor/<n>` | `xile-city2d:v1/building/district-0-5/floor/2` |
| Logical room | `<floorKey>/room/<room>` | `.../floor/2/room/classroom` |
| Entry door | `<buildingKey>/door/entry` | `.../building/district-0-5/door/entry` |
| Current floor door | `<floorKey>/door/exit` | `.../floor/2/door/exit` |
| Existing server address | `<plotId>:<n>` | `district-0-5:2` |

Thus the live classroom maps to building `district-<city>-5`, floor 2, room `classroom`; the clinic venue maps to its existing hospital `plotId`, floor 1, room `clinic`. For either floor, person/presence, door, room, and item consumers use one `legacyRoom` alias. Logical room keys do not split a floor's current shared presence layer.

Entering a building now remembers the exact street x/y and door address in memory. Floor changes keep that return address, and leaving the building restores the saved street position. The existing 2D lobby/floor art and Ginkgo entry remain in use. The browser build manifest includes the new module.

## Existing runtime and PR19 comparison

The baseline already has a live City2D interior in `site/city2d.js`: entry uses a venue stop, `enterFloor` selects a floor, classroom seating is on floor 2, clinic buildings use the healthcare venue, and people/presence/items share the `roomKey()` provider. The adapter was attached at that provider and at entry/exit, rather than introducing a parallel interior simulation.

`refs/remotes/pr/19` is at `17ed768df6066079b3a9bb2606afa2a416f4801e`; its merge base with baseline `dc73b569` is `57f34ff729e7a284669630911252bf968453b7bb`, so a direct baseline-to-head diff includes unrelated branch divergence and deletions. Its M47 interior work (`a0a840f`) adds the separate first-person `/explore` Three.js route and `site/three-walk/interior.js` / `interiors.js`. It does not provide a City2D address adapter or share City2D room coordinates. No PR19 files were copied, and no PR20 baseline feature or geography, identity, save, or production data was altered.

## Checks

- `node --test tools/city2d-room-links.test.mjs` — 5 passed.
- `node --check site/city2d.js` and `node --check site/city2d-room-links.js` — passed.
- `python3 tools/build-city2d-worker.py --integrated` followed by `node --check /tmp/city05-room-worker.mjs` — passed; the integrated build includes the new module.
- `git diff --check` — passed.

I did not run a browser recording. A concurrent `tools/with-society-preview.mjs` session was already running `tools/test-ginkgo-campus.py` in this shared workspace; preview guidance calls for one scenario at a time to avoid competing browser/rendering load. The check therefore covers the isolated address contract and module/build integration, not an end-to-end recording.

## Open integration gap

The clinic operation is not presently tied to a clinic room by the authoritative LIFE service. `development/society/model.mjs` checks a valid sector-4 firm, stock, and patient condition for `type: 'clinic'`, but does not validate `spot.room`; the Society panel exposes the clinic action without requiring a hospital visit. This change provides a stable clinic room address and keeps the legacy `district-<city>-4:1` alias, but does not claim on-site treatment is enforced. LIFE must add a compatible room/location rule before that claim is valid.

Return-address state is session memory only. Indoor location is not persisted across reloads, consistent with the existing runtime. The server still stores legacy room strings; moving it to versioned room keys requires a separately reviewed dual-read mapping so older clients do not split a shared room.
