# R838 narrow civilian vehicle headlamp visual correction (publication paused)

Actual current renderer b8be59655c2c66887aa7308686d06ed89accb84d24e4e7bb235284d82b656c86 from R838. Earlier source commit 5bbf37d5e0418fa87c6e91700615d8e47670f9cd aligned ordinary body and cone transforms, but narrow civilian vehicles still had degenerate bright lenses: v-bean half-width 15 gives from9,to9; original fixed ±1.5 beam mouth extended outside that physical bright lens. The fix derives a positive inner lens inside the existing outer lamp seat, leaves wider car/coach original geometry identical, and clamps the mouth to half the real lens span. No lights operation, NPC, traffic, body dimensions, road, physics, equipment or permission change. Model data unchanged.

Actual local Chromium 158.0.8127.0 used the exact six public packed R838 modules, real Canvas2D fill/stroke and real raster pixels. 126 cases: 13 civilian/ordinary types including buses/coaches, multiple camera yaw/projection combinations and low/high lamps. Old example zero bright lens area, 0 bright pixels, 3px worst mouth offset. New example each lens 20.1999604px², 32 bright raster pixels, 0px offset; compact case old offset 1px → 0.0000001734px. All 126 candidate physical lens/beam cases pass: max difference 0.0000010778207979456056px (floating point), 86 unaffected wider model cases equivalent observed render records. Actual light-off paints zero cones. Existing focused native light tests 3/3 (auto mode, low/high/off, reverse/brake). The fixture initially incorrectly counted expected exactly two bus strokes although existing hull redraw emitted the same two twice at some angle; fixed assertion to retain authentic old/new equal redraw; then all passed. Synthetic fixture, zero external network and production writes; no formal website test claimed.

Actual before/after PNG: [R838 narrow car and compact lens comparison](r838-vehicle-lens-before-after.png). Reproduce XILE_R838_FIXTURE_DIR=<exact six publicly extracted assets> XILE_UI_BROWSER=<local chromium> node tools/world63-r838-vehicle-lens-browser.mjs with optional XILE_VEHICLE_LENS_SCREENSHOT. Test runner pins original raw assets and exact reverse.

Read-only code artifact check: actual R838 main 1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d → hypothetical one-asset raw transformation 16cd43027988b2487a008808196d85ecbeb3e71d0123312c0a095f58e9d934bd; raw renderer b8be59655c2c66887aa7308686d06ed89accb84d24e4e7bb235284d82b656c86 → 4c89ce267b35d665aba1e418fce675c6606cee8cbbf9db5fc89d93d684a25527. 43 modules42 unchanged,266 gzip265 unchanged byte-exact, complete inverse. **Not release-ready as-is**: existing 19 direct imports and their cache graph need explicit current release cache pins/normal build after user resumes publishing. No touching shared city2d, road, transport, housing or authoritative files in this source PR. All below exact current direct public asset pins/refs checked once; runtime ownership unchanged. Future release owner must preserve latest package and use established cache strategy, not force this historical one-asset main.

- /city2d-highway.js caf07de39746b4014d8cdb36691df87e7bdd090a095b7224d407a41286b7b561 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-drive-practice.js 85fffe96199789ccabbfb7a5bc2c20945e4df76e64444a4870de48c7c4f3a97d → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d.js 3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719 → ./city2d-vehicles.js?v=w63owner2-r338
- /city2d-art.js a8d5e8e03dbd47012d1692a4fe379bdabb99a80c84e508ce70a5334299ed95f5 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-combat-parking.js 9d106e32b7bc30c372315ab9a2948df9c49127e6334a7f50f58bb91f0dcab8a6 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-npc-street-mobility.js 48a0a5c0fcba87e0cb2c3418903f501844655520cdeda18c01ad81da712812b6 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-quay.js 0741dcacc17c568ac6d97affa441f9d51eeefd24353249d77ad34230b2f2f681 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-incident.js 36d0e1c8d22ba6ec12d10f691fbde7c042031297cbcfef5442d055868626e318 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-cab.js 64d247d1799ff1a6a8d760489c76cb40c8c47b3323d592f2188cedb6df4c1516 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-boulevard.js 515b6eb8969551a1095987899dcc3f8ea9261b89e026d334c2f1733e8daf4966 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-road-camera.js 427776fd04df510420f0b11a37b51c809e1bdc75a5a8f39e99f653269d324ff5 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-traffic.js 71ef6a3c1944325d2d747c04d2c87c8898c03a6b94938974a6277133009c759f → ./city2d-vehicles.js?v=w63owner2-r338
- /city2d-depot-bays.js 61381f4c2465149559a78ee74f136a51eab85507dbc07dda1902826920dfba05 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-physical-bus.js b2f26be5b1f234b571262f97cd8e104be6f226a3f4ce1b9951c69ede3db41ec4 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-xuelin-bus.js 19849a3da79f20b2f33afd4ec15bbe51bed2d33313008b1b9f12ea8c01ab5af7 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-bus-schedule.js 5039ef400e5e58612433489e9145b24784bb17c2b0ad5faba3822b9979962b27 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-regional-bus.js fa7f337c3fb0f18d4d85def2c40c209d7ef71ca5ffcd77059ef6b92fe2ec72df → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-transit.js db3a679bbf77c23fc7b8c3820a0d6402e66edce8de1fca0f0a398829dfb6e466 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
- /city2d-society.js 327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101 → ./city2d-vehicles.js?v=w63owner2-r149-pr71
