# R1034 signed mixed-map walkway preference — isolated candidate

Baseline source: `48d8f2adfcc289ccea0480f0cd19e8aee9ef5234`. Original signed YX district SHA256 `8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4` (unchanged; no formal geometry, asset, authorization or record writes).

## Scope and real result

Only an existing originally admitted mixed measured/retained ordinary urban pedestrian edge is eligible. The graph first keeps original clear/direct or original walkEdge admission; the preferred path uses the actual measured standard walk strip, retained localFootwaySpan center, strictly equal original corner endpoints, unchanged signed street id, and a short real clear boundary join. Each local sample and interpolated segment stays on the existing painted dry footway; every final segment passes original complete clearance. No permission change, no new edges, no false crossing, no forced route through walls/water. No new paint is drawn across the remaining narrow seam.

Actual signed cases: 9411/11564 vertical old off-strip 262.6314 → 14.3255 game units; 9404/11559 horizontal 239.2381 → 0; 9399/11550 four-lane taper 189.2941 → 20.3992. All 3 same forward/reverse graph ids/endpoints, no unmarked road. Full original route 9399: same three street IDs, same endpoints, length 22m → 25.0283m; both ways valid.

Full controlled paired comparison 196 mixed tile pairs, 379 originally admitted vs 379 candidate pedestrian edges, all 379 changed for the better, 0 worse, 0 new/lost, 0 new unmarked-road passage. Sampled old+measured strip-outside length 61967.6624 → 10953.2841 game units (82.32% reduction); residual is physical join/corner, not represented as new pavement. This is a signed YX sample, not all national roads.

## Regression and mixed-cache

Actual signed fixture old 0/4 (three original unpreferred paths and complete original route still off-strip), candidate 5/5 including all 196 pairs; existing original `development/map-versioning/rebuild/streets.test.mjs` 4/4 including one-way/closure/zebra/wall/water/bridge guards. Node syntax both. New ground + old graph and old ground + new graph: exact three neighbor sets and same full original route; optional callback absent/ignored degrades only to original accepted route, no missing export. Runtime test only; no website acceptance claimed.

Run: `CITY_NATIONAL=1 XILE_ACTUAL_YX_DISTRICT=<exact signed raw fixture> node --test tools/city2d-actual-mixed-walk-seam.test.mjs development/map-versioning/rebuild/streets.test.mjs`.

## Source and same-owner packaging

- `site/city2d-rebuild-ground.js`: Git 7272c0d495a663e8bc537e49dcea966cf4034813 → 72eb0783869d6edeff714d9c59e608e859c1bbc1; raw source SHA256 5379323a2aee437642e1c58687e6a0295e0a2efdbf07c9010caef22dcf31bbf8 → 12032933b5a4ba4202432af73bb29e570d339a690ab94c32373a47e8e92e9ccc.
- `site/city2d-rebuild-streets.js`: Git d840b3702fed06f8c77078635af4e5fa3d0033f4 → 79b4b3bbfec3d3123a608c32f5f04f8a8b4b906c; raw source SHA256 5af0a3dd4d1c2b6a82b09a08deb4884833137ac72a85b337c23350d74ed2b64f → 92bb2f360e32bc9533b4eeafcfc94e4ad91d9b0de46962c2a9398e8da868ee2b.
- R1034 original site `city2d-rebuild-world.js` invokes `streetGround`, and the browser `walk` delegates to the same module. Official server `journey-footing.mjs` (Git 4ab8263f...) and `entry-point.mjs` (8ecb7713...) import same exact source, but call unchanged clear/lookup, and `world63-vehicle-water-map.mjs` (a3200bd0...) similarly constructs the unchanged geometry. No formal path authority or collision checks modified. The official source graph may be bundled in multiple production owner modules; a root-controlled exact current packed dependency audit and same-source compilation/rollback are mandatory before deployment. No current Worker body was modified or a prior old owner artifact reused. The two raw source SHA values are not asserted to be live packed module hashes until independently verified.

Do not infer completed official release, broader route coverage or map signing from this isolated source PR.
