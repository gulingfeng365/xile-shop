# R1037 selected-route original painted footway correction (v3)

Supersedes the unissued #1955 v1; do not deploy v1. Exact R1037 parent `d4db478c0aa4a3eba4a5ed3ec158a8c71ba6ea7d`, raw world source f8f41135c3840fabc7e9b1bec3623786b08a2370, current district index source 038032b8fdb946672a01a536eb1f72b895c60387. Actual raw YX district SHA256 `8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4` unchanged. No geometry/authority/ownership records or signatures written.

## Real issue and constrained fix

Original graph chose a collision-clear diagonal over existing painted sidewalks at real native/measured seams. The original A* search, accepted edge objects, previous cost, original direction/closure/one-way logic, public street IDs, endpoints, ground.clear/lookup and all physical/authorization predicates are retained. v3 computes verified painted-strip preference **only for selected existing route edges**, then recomputes real walked polyline length (including real boundary join). It does not claim globally minimum duration for the more faithful path; the underlying original route choice is unchanged. Original unaccepted edges are never opened. Unrelated native/native and measured/measured edges keep exact original behavior. No pavement is physically added.

Three signed examples 9411/11564, 9404/11559, 9399/11550, old native off-strip lengths 262.63/239.24/189.29 → 14.33/0/20.40 units. Full signed paired edge survey: 196 mixed pairs, exactly same 379 originally accepted street edges after v3; all 379 improved, 0 new, 0 lost, 0 worse, 0 added off-zebra carriageway passage; combined old/measured off-strip length 61,967.662→10,953.284 units (−82.32%). Residual is actual short junction/boundary transition, not a new signed sidewalk. Same prior three street IDs short four-lane route 22→25.028m, reverse same.

## Eight real complete routes / performance

Eight exact actual signed street door pairs, 374.8–791.3m, all original street ID sequence hashes unchanged, all original endpoints unchanged, each v3 segment accepted by the **original** server-compatible ground.clear and candidate clear. Every actual route distance recomputed (0–14.58m longer due existing footway preference). In the current R1037 district-optimized source, fresh ground per query, prewarm both, alternating order over eight repetitions, sum of each route's median: original 391.09ms → v3 373.50ms (−4.50%; sample only, not production frame rate). Per-route medians old/new ms: 84.47/88.70, 21.36/19.20, 1.22/1.13, 115.57/96.94, 44.18/51.63, 7.99/8.01, 63.80/54.91, 52.50/52.98. Earlier unoptimized v1 384.39→634.42ms (+65%) was rejected; earlier v3 on preceding district index measured 210.91→207.20ms. Do not promise all individual route latency improves.

Signed candidate 6/6 (including actual 8 complete routes and real full 196 pair scan) + unchanged existing street tests 4/4 = 10/10 with current R1037 exact district/world source. Earlier baseline red 0/4 for actual seam symptoms. Both mixed cache permutations (v3 ground + old graph, old ground + v3 graph) retain exact original three neighbor sets, short and long complete routes, and original clearance accepts all new route segments. New import names already existed in old native streets module. No new named owner exports. No browser acceptance yet.

Run `CITY_NATIONAL=1 XILE_ACTUAL_YX_DISTRICT=<verified exact raw fixture> node --test tools/city2d-actual-mixed-walk-seam.test.mjs development/map-versioning/rebuild/streets.test.mjs`.

## Source/actual static delivery

Git ground 7272c0d4…→570dd1f3e564d378959ca906134659d344ceb7e4; graph d840b370…→417365b100f74943ad275bd6802ccaddcb1e4a1b. Exact actual packed base hashes supplied by root; source forward/inverse anchors exact; see `world63-r1037-mixed-walkway-static-patch.json` (six graph anchors, five ground including version, one world version anchor). Publisher must verify actual packed previous SHA and calculate each target SHA/reversible patch from actual current files; then bump the subsequent existing session→game→city→HTML cache references preserving newer release suffixes, rather than overwrite shared current files.

R1037 official journey/entry/water owners use original same ground.clear/lookup, unchanged by this route projection. They accept each actual v3 route segment. No server authority change or production migration is requested. No formal release or website QA claimed.
