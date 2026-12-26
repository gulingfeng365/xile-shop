# #592 / #598 combined candidate on formal R500

This is a reversible pre-release artifact, not an activation record. Source changes are taken unchanged from PR #592 head b5691177a52074aa5f8142738588317d29835093 and PR #598 head 2edd2b4a39a4e43c0234c90eb822fa06c9e398f3. The combined generator composes those two independent static patches onto the exact current R500 main Worker. Do not merge these implementations a second time if this combined source is selected instead. No production traffic, bindings, data or accounts were modified by the candidate test.

## Exact preparation

* Formal R500 source Git `4da0bab76dc31ac4b283f9e3ec3f7537a38a6f37`, main SHA-256 `f5ebe8c1383a09ee46332eded0a5f804de906d568b17b426fc1db079ef4fc89c`.
* `CITY_NATIONAL=1 node tools/xl32-g09-r500-combined.mjs R500.mjs f5ebe8c1383a09ee46332eded0a5f804de906d568b17b426fc1db079ef4fc89c NEW.mjs DELTA.json`
* After #592 only: main `b9f8bf7f47f800c50d9074716173f69640977845bcfef5ba2ebc1556435651ba`.
* After #598: main `d4ac6a06251dcda1eca8c09a6b3c26a42ac482ba88f38d25a3a45f2d08abbc5d`, 3,179,903 bytes, city script `74e9f130e6463166d11a7b1f9ac005988c80c6090c83c42106c1387abf1cec7d`, page `786992752f5fc56f42fce79d08f6ef8a3f8200c37c2c3aef53183265f0729d25`.
* 186 static entries, 184 unchanged; only `/open-world.html`, `/city2d.js` replaced. Each stage's inverse reproduces the prior byte-identical main SHA. Direct two-field replay matches the combined generator byte-for-byte. Existing Worker server code, 5 auxiliary modules and 40 bindings are not touched; the R499 formal-role farm gate and R500 life expansion guard are preserved.
* Existing auxiliary-module SHA-256: `pop-pilot-runtime.mjs` 0c523b87806b466bb3d2266887cfeb465db5e31d1a041a83c877ab2ba3f56803; `pop-retail-pilot-runtime.mjs` bafb9515349e165291d41c397690e87177c732599d7ed5d600b0fecf584f141c; `pop-service-pilot-runtime.mjs` b75ab454bd50ba5b6de41c10469e416e1abba01686db0af837e9c45f3ed34eb5; `pop-lifecycle-pilot-runtime.mjs` c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035; `pop-named-market-runtime.mjs` 385ebef1ae9becbf3b7e5f912eff68d6734640e552c9e23468395d2d06a8baf8.

## Actual R500-combined prechecks

1. `node --check NEW.mjs`: passed.
2. `CITY_NATIONAL=1 node --test development/society/world63-workplace-continuity.test.mjs development/society/world63-workplace-resume.test.mjs development/society/world63-workplace-space.test.mjs`: **16/16 passed**. Real 63-city doors, both orders of neighboring construction, wrong floor/premises/foot, apartment boundaries, old-room exact recovery, occupancy, reachable work spots, mismatched and inaccessible floors, same-seat ownership. Mapped 1,953 spaces, 22,617 points, 154 arrivals and 154 returns; these are checks, not player use or formal NPCs.
3. `CITY_NATIONAL=1 FARM_CANDIDATE=NEW.mjs node --test tools/xl32-farm-formal.test.mjs`: **2/2 passed**; official build refuses unauthenticated, missing, stale and paused roles without financial changes; genuine synthetic session retains farm scope, no produce receipts, original bank deposits unchanged.
4. `CITY_NATIONAL=1 node tools/xl32-g09-r500-asset-smoke.mjs NEW.mjs`: passed on packed candidate, native ephemeral SQLite fixture. Guest redirect 303 to own account; signed synthetic actor GET /open-world and /world63-assets/city2d.js both HTTP 200, returned bytes hash equal to packed content, bank amount remains 100; no production credentials or data.

## Browser evidence and scope

Original #592/#598 author ran isolated 320/390/1280 Chromium scenarios of actual nearby opening, scene recovery and exit, plus 390 touch real stair climb, firehouse second-floor reload, return, 6-stage no-business-write flow. #598's reported stacked city hash already equals this exact new candidate `74e9f130…`. R500 only added three server life growth related anchors, not static scripts; the new static script and prior tested script byte-match. In this current environment /usr/bin/chromium points to missing /opt/codex/browsers/chromium; official Playwright download returned HTTP 403 and stopped. Thus no new R500-combined Chromium execution or live website verification is claimed. Existing browser evidence is reused together with exact packed R500 native checks.

## Formal acceptance and rollback

After unified release-slot acquisition, verify latest active version, unchanged 5 modules and 40 bindings, exact declared main SHA, keep R500 active Worker version as rollback. Official website ordinary authorized visitors: approach existing real business, enter, refresh same indoor workpoint and leave at current legal door; approach existing firehouse, enter, climb real stairs to F2, reach public service point, refresh and verify same floor/point, descend and exit. Do not create or buy a new official lot just for these tests. Dynamic neighbor construction is still only isolated acceptance unless witnessed naturally. Roll back to exact R500 Worker, not database restore; preserve already active sessions and data.
