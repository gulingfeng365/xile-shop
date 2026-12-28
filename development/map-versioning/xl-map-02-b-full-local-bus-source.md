# B28 · complete original authored local bus source (not operation)

B previous bounded per-city samples were not the complete original authored city bus catalogue. This read-only adapter enumerates all existing source route specs from original `readCityBusSourceSpecs` in all 63 cities, checks each actual original marker label/action, original source district/city and exact A public source marker, and independently reads original `surveyBusBerth` for every endpoint occurrence. It runs the **existing original `physicalBusWork`** for both directions, with bounded generator work and no replacement path/vehicle engine. A compiler result is original static hull source geometry only; actual passenger operations, ticket/seat/authority, real vehicle state, arrival or elapsed travel time remain unknown. Endpoint source foot/vehicle berth agreement is separate from source marker identity. Source compiler geometry digest uses actual original pose points/heading and original source distance, never modeled travel time as actual travel. Original pose/adjacent midpoint clearance is the existing compiler's own native implementation, not a new operating grant. Current A source and relevant district source pins are checked before/after bounded work. A raw original marker can be verified in the source map but absent in the older A archive, never treated as a missing map station or as current A-pinned route proof.

`createFullLocalBusSourceReview(...).query(routeKey)/review(q)` accepts original source route keys only, exact source route digest and revision. Stale source/district pins and compiler budget limits remain unknown. `markerCatalogue(reviews,{sourceCommit})` and `missingMarkerCatalogue` regenerate all actual source-marker public rows / just the missing older A marker subset after checking complete unique authored routes, source digest, exact actual original marker/foot/berth against original source and current archive pins, and receipt digest. A may independently rebind original owner-source adapter version in its own candidate archive; no A registry is written by B. No source ID is invented, no duplicate existing marker is silently merged, no service operation is asserted.

Actual original R850 source, exact older original A archive b8ee59400a2d5b645c80cd063875d3d1edb604e50049d5b9eb01beaaa5308c59, registry b7fcf4e3cba1a32f53f05d32b3e64679fc8b2d7da5808760b6c7c1817708e0a6. All 63 cities, **87 actual authored original local bus circuits, 161 unique original source markers**; all 87 original source compilers returned both legs (174 legs; 281,196 actual static source pose observations), all 174 endpoint berth source occurrences verified and all 87 agree with compiler's original endpoints. Zero original sampled administrative unknown or cross-district transition in this source route set. Older A pin status 147 exact markers, 14 source markers absent, no altered/mismatched marker geometry. 76 routes with both A source endpoint pins, 11 route pin gaps; all 87 actual original compiler geometries still separately observed. Neither 87 nor 174 means actual running service. Exact A gap 14 includes source mapped capital and other cities; each has actual original coordinates/district/route key, not a constructed replacement station. Source marker catalogues use actual sourceCommit/sourceRevision R850, B full original route observation is this independent candidate code pin.

The durable public `xl-map-02-b-full-local-bus-source-observation.json` SHA-256 8e365855c5a81d655cb6a531a30a51944ebd5081efc66a1f5793cf6d80ababc4 includes all 87 original route/end markers and both directional source geometry digests/counts, source admin pins, original 14 older A gaps. Separate `xl-map-02-b-full-local-bus-marker-catalogues.json` SHA-256 7e219637f502f8d345e38b77fadbdf57162148e388d5164edf48d01fd7db22dd, full original B source catalogue digest 47e993c1c4228bb6255257485ff9e389c3b0ad4080b0e0d42bdf07a88c37d324, exact 14 gap-only catalogue digest 255368ab6ca9d42a62492e38847e332612442609f84f0b1c6e3571dc9d01da21. Full regenerated raw source report SHA-256 55d26d61f9e0833b55eef68d98fa6252b0d95da68da7ebf69b3a88ea5514b19a. Source arrays, route proofs and exact source marker gaps can be independently replayed. Actual full compiler 2/2 ~19s local, including stale/malformed source, forged rehashed marker, duplicate route and budget tests and exact durable split replay. This is isolated original source performance, not actual server/online transit.

## D original campus markers near the old A source gap

Independent D65f1579 actual original campus owner archive, all 296 rows/1,417 candidates reviewed against the 14 original bus marker gap locations, found exactly 3 actual original education doors in same district/bounded original local range; all three real original door→source-marker static paths verified with original `proveOriginalDoorToMappedStation` under B raw source marker evidence. Existing D building/entrance A source pins remain exact. These three old A station pins are absent, so **0 additional A-pinned B27 source walks at the older archive**. Original D campus proposal still unplaced and not a new dual-entry world frame. Actual raw source paths:
- road-758618988 YD-BC-04-D01 → stop189654747, 6.527369m;
- road-911496296 YD-JH-03-D01 → stop227874074, 5.811339m;
- road-689358220 YD-YL-04-D01 → stop172339555, 6.125m.

Each actual source path has 26 road-lip sample occurrences, actual boarding/route operation/arrival unknown. These are **raw original source proofs** pending A independent marker-pin reconciliation; do not infer current A-pinned route, proposed campus road, authorized operation or formal arrival. Durable `xl-map-02-b-campus-bus-gap-source-observation.json` SHA-256 1641fa141a5bf8ac6711f8cdb35ef57ae623247d580eadcdf4235eaed7dfc6cf receipt digest 52a7cc4c606264d96ee6493ca38f41d6f57ebbae704825194d18ccaca69fa0fb exact original D and B marker route/source pins, full three original walking path observations. Actual test 2/2.

```sh
CITY_NATIONAL=1 XL_MAP_A_DIR=/path/to/A/development/map-versioning \
XL_MAP_A_ARCHIVE_DIR=/path/to/older-A-original-registry-archive \
XL_MAP_A_ARCHIVE_DIGEST=b8ee59400a2d5b645c80cd063875d3d1edb604e50049d5b9eb01beaaa5308c59 \
XL_MAP_B_FULL_LOCAL_BUS_EVIDENCE=/tmp/b-full-original-local-bus \
node --max-old-space-size=1200 --test --test-isolation=none development/map-versioning/xl-map-02-b-full-local-bus-source.test.mjs
```

For separate D gap source test use same A environment plus:
```sh
XL_MAP_D_CAMPUS_DIR=/path/to/exact-D65f1579/development/map-versioning \
XL_MAP_D_CAMPUS_ARCHIVE=/path/to/D-campus-archive \
XL_MAP_B_FULL_LOCAL_BUS_SUMMARY=/tmp/b-full-original-local-bus/summary.json \
XL_MAP_B_CAMPUS_BUS_GAP_EVIDENCE=/tmp/b-campus-gap-proof.json \
CITY_NATIONAL=1 XL_MAP_A_DIR=/path/to/A/development/map-versioning \
XL_MAP_A_ARCHIVE_DIR=/path/to/older-A-original-registry-archive \
XL_MAP_A_ARCHIVE_DIGEST=b8ee59400a2d5b645c80cd063875d3d1edb604e50049d5b9eb01beaaa5308c59 \
node --max-old-space-size=1200 --test --test-isolation=none development/map-versioning/xl-map-02-b-campus-bus-gap-source.test.mjs
```

No signed source, formal map, source record, bus engine, operation, deployment or actual travel modified.
