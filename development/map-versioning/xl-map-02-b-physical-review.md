# XL-MAP-02 B · shadow physical envelope review (R850)

This development-only reviewer consumes C/D owner candidates by exact digest, A's existing public building and entrance registry and exact current shard pin, and B's original 199-line source dependencies. It re-reads original source lot and entrance, matches their rectangles and marker to A, verifies the supplied candidate through an injected owner reader, and uses the exact A boundary locator. Missing, ambiguous, changed or denied owner evidence fails closed. The sample test's local owner catalogue/candidate callback is only a development fixture over the actual C/D output, not a construction/rights receipt.

Review adds only candidate rectangle portions outside the original footprint to a temporary tile collision proxy. No original map box, door, route, address, authority or persisted world is altered; shrinkage does not remove geometry. Existing door-edge paths are re-probed stepwise against the proxy. The original street/footway/water predicates and original bus-oriented hull probe are reused. Local road and footway points are sampled every 6 world units (at most 0.25m) inside same-tile added geometry; static bus hull checks use near-envelope road points at 1m spacing in two headings, only count newly obstructed originally clear hull probes. Other mapped building envelopes, nearby entrances and scoped source path segments are reported separately; cross-tile candidates are blocked, and their local partial evidence does not certify adjacent tiles. Line district dependency is not exact intersection: direct intersection with added geometry, nearby source segments, district-only dependency and unknown source paths are distinct. Rail source curves are sampled source alignment, not dynamic trains. Source IDs stay unchanged; geometry/sample conflict is not evidence of an already modified route.

`createPhysicalEnvelopeReviewer(...).review(q)` returns blocked reason, local evidence and source pin. All outputs are blocked for actual construction/activation because land rights and full routes are not verified. `summarizePhysicalDistrictReviews` produces every 296 district rows with explicit unknown for no samples. A visual request is rejected from this physical path; use the separate B visual editor bridge instead.

Development regression (when A/C/D modules are in the composite's directory, omit overrides):

```sh
CITY_NATIONAL=1 XL_MAP_A_DIR=/path/to/A/development/map-versioning \
XL_MAP_C_DIR=/path/to/C/development/map-versioning \
XL_MAP_D_DIR=/path/to/D/development/map-versioning \
node --test development/map-versioning/xl-map-02-b-physical-review.test.mjs
```

One real D candidate per district is chosen by a deterministic school/actual owner-plan order with preference for same original tile; a separate unchanged existing-envelope candidate checks no added geometry. Actual C candidate road-947021813 remains cross-tile blocked. The D fixture is a bounded sample, not exhaustive building coverage: 296 districts, 233 cross-tile unknown, 46 observed static conflicts, 17 rights and complete-route unknown. Among 63 same-tile D samples, 38 hit original road ground, 41 lost at least one previously clear static bus-hull probe. One original door-edge proof was obstructed in the complete 296-candidate sample. All 38 road-hit samples also lost a static hull probe; the union of road/hull/door-path observed impacts is 41 of 296 (41 of 63 same-tile). Counts overlap, not a count of impaired official roads. Six of 199 existing B catalogue lines have unknown source paths. No site is promised to be feasible, and no source path is changed.

Additional real Chromium browser regression over the B-generated candidate gallery:

```sh
CITY_NATIONAL=1 XL_MAP_B_CHROMIUM=/path/to/chromium node --test development/map-versioning/xl-map-02-b-road-review-browser.test.mjs
```

It generates the real R850 gallery, loads it in Chromium, clicks open/close at 1280×800 and 375×760, verifies original source door IDs, blocked reason, actual marks and retained source line labels; checks horizontal overflow and applies real mobile visual viewport 1.5× magnification through Chromium CDP. This is a local generated gallery, not normal site browser/phone acceptance or a live transit service test.
