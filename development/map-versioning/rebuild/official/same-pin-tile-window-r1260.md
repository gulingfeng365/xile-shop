# R1260 same signed-map district-window cache continuity (source candidate only)

The official R1260 world leaf invalidates every registered tile on same-pin neighbourhood change. Its game callback then invalidates every raster, even if the same immutable loaded block/ground data remain valid. This candidate reuses only the near LRU tiles that can prove exact current geometry. It is not a map revision transition or a change to any position/identity owner, permissions, storage, movement semantics or official signed assets.

* At most eight most-recent measured tiles are checked; admission stops at six milliseconds. A single native check is synchronous and cannot be interrupted by that budget. Every other tile follows the former removal/rebuild path. Changed native topology epoch fails the entire retention plan. Same pin is required both at window and original tile.
* The exact same immutable block objects, signed gate source bindings, street segment/crossing/turn metadata, bridge solids/wet/rails and mixed transitions must match. The stable tile and methods then delegate to the freshly constructed current ground frame; no old neighbourhood query closure. The current route/ground/crowd owners still refresh. The compositor redraws and only exact sourceTile bitmap/ground entries may survive.
* Actual read-only geometry from the official R1260 signed map: 24/24 original and next tile equivalence in same-pin adjacent window, 648 point checks, 96 turn checks, one actual mixed seam with two transitions, seven negative source seams and seven source-only admission/raster fixtures. Latest budget sample 8 proofs in 5.105 ms; an earlier sample crossed 6 ms during a single proof. Full24 rebind sample was not uniformly faster than full rebuild; no CPU speedup or frame-rate claim. Actual four-leaf parse and complete exact reverse anchors are in the proof.
* Normal/retry dependency cache chain must be recomputed when composing concurrently changed official leaves (world→session once→game once→city twice). The source candidate semantic anchors do not themselves deploy or change the signed map.

Run static source-only budget/bitmap seams from the repository with Node:
```
node development/map-versioning/rebuild/official/same-pin-tile-window-r1260.static.mjs
```
Run the actual signed public geometry fixture with the exact R1260 decoded world file, actual native geometry roster directory, approved original compiler repository, and actual signed map directory:
```
CITY_NATIONAL=1 node development/map-versioning/rebuild/official/same-pin-tile-window-r1260.real-static.mjs <world-leaf> <native-geometry-dir> <compiler-repo> <signed-map-root>
```
All inputs are pinned read-only source; this is not an alternative game environment. The proof stores source leaf hashes, exact anchors, inverse and static checks. No gameplay, DB, account, private trajectory or official write was exercised.

Official QA remains necessary on the actual site after authorized deployment: navigate an actual district neighbourhood boundary with previously visited nearby streets still visible; check no new flicker or disappeared road/building/parked identities on ordinary movement, actual doorway/transition and mixed-seam crossing, input responsiveness, real route and crowd updates, and refresh preserving the current reached position. If geometry changes or cannot be proved, original eviction must occur. Do not interpret this source-only static evidence as official gameplay acceptance.
