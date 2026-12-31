# National independent population / education candidate (R502 exact evidence)

This is a release-preparation checkpoint for #523/#525/#535/#540/#573/#575/#577, not activation or official acceptance. All source for the national slice is inherited from their verified stack at #577 `a0d7a483713db028dd16ffffc4190d21f58f14c4`; only the new bundle-only exact generator, R502 native fixture adaptation and this note are additional. The shared lifecycle code includes the #525 bounded age planner with unchanged scalar age rules. Existing deployed lifecycle and other runtime artifacts are not rebuilt or substituted by this release.

## Reproduce without any database seeding operation

1. `CITY_NATIONAL=1 ESBUILD_PACKAGE=<installed esbuild lib/main.js> node development/society/world63-pop-national-runtime-build.mjs OUTPUT_DIRECTORY`
2. Use `world63-pop-national-release-compose.mjs <EXACT_CURRENT_MAIN> <VERIFIED_CURRENT_MODULE_MANIFEST> <CURRENT_AUX_DIRECTORY> <NEW_RUNTIME> <OUTPUT_DIRECTORY> <EXACT_CURRENT_MAIN_SHA> <EXACT_RUNTIME_SHA>`. Main + every previous module hash and byte length must match the acquired current deployment. Current official main will change while other teams publish; rerun the composer with that exact active base, never roll back to R502. The composer requires a single known protected A2 anchor and adds only three individually enumerated paths.
3. Candidate runtime SHA-256 `c15034a59602231443c866a8591dafa4511a27d4b939a2ab63cc4fbff59d51ce`, 967072 bytes, rebuilt using esbuild 0.28.2 and byte-identical to #573. Bundle generator does not produce seed SQL or expose bootstrap.
4. Actual R502 base Git `b5e699ffce8365bd6d8fbf371667426a89c6adb4`, main SHA `253d2ffca3eaed85d55eec6148277d541fc72c2b6f163c5e42892c56f7b94da1`, 3180371 bytes. Exact R502 candidate `6d20c383130705979d591b07d7a710f740d6c2f2143939fbf94cf70320eb8cdb`, 3180669 bytes. One +298-byte insertion only; removing the inserted route recovers every prior byte. Original A2 function unchanged. All existing game static assets, including R502 additions and R499 formal-role farm gate/R500 life protection, remain exact.
5. Prior auxiliaries verified at this base: pop-pilot-runtime.mjs `0c523b87806b466bb3d2266887cfeb465db5e31d1a041a83c877ab2ba3f56803`; pop-retail-pilot-runtime.mjs `bafb9515349e165291d41c397690e87177c732599d7ed5d600b0fecf584f141c`; pop-service-pilot-runtime.mjs `b75ab454bd50ba5b6de41c10469e416e1abba01686db0af837e9c45f3ed34eb5`; pop-lifecycle-pilot-runtime.mjs `c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035`; pop-named-market-runtime.mjs `385ebef1ae9becbf3b7e5f912eff68d6734640e552c9e23468395d2d06a8baf8`. Preserve all later unrelated added modules too, if independently released.

## Actual R502 exact native verification

`CITY_NATIONAL=1 MINIFLARE_PACKAGE=<installed miniflare/dist/src/index.js> NATIONAL_MAIN=<candidate> NATIONAL_PRIOR_MAIN=<exact R502> NATIONAL_AUX=<five original modules> NATIONAL_RUNTIME=<new runtime> node --test development/society/world63-pop-national-r502-native.test.mjs`

Native Workerd / Miniflare 4.20260730.0 fixture: **1/1 passed**, test 26.023 seconds. Original A2 hash-only fixture session correctly denied other/missing/expired/invalid sessions and cross-origin requests. Signed synthetic fixture sees year0/revision0/296 complete district records, population 25,000,000 and 38,172 anonymous cohorts; GET adds no events. Start locks synthetic-national-learning-v2, one district commit yields rev2/year1, 1/296 education coverage, 25,000,000 and 38,173 cohorts. Retry is exact replay. Other isolated fixture D1 and formal fixture state/balances untouched. No official account/secret/production DB accessed. This is the same unchanged runtime and policy as #573's four-year pure / two-year 592-step native tests and previous 360px panel browser proof #575, not new claims about formal users.

Shared #525 scalar/chunk age planner preservation regression: `CITY_NATIONAL=1 node --test development/society/world63-occupation-lifecycle.test.mjs development/society/world63-occupation-lifecycle-batch.test.mjs` **13/13 passed**, 10.460 seconds. Verified protected clock, cohort identity/qualification, school-to-work transitions, 296-district census conservation, file recovery and no unsupported formal appointment/payroll. The exact stack was also rebuilt from the R502-based source integration tree and runtime SHA matched byte-for-byte.

If prior main changes, run the generic composer, check exact original A2 and remove insertion byte proof, and adapt the expected prior/candidate hashes of the above test; reuse unchanged runtime tests. The root maintains one serial release slot. Do not deploy old candidate independently.

## Release boundary, bindings and on-site verification

The earlier handoff confirms an already-created independent physical D1, ready=1 revision=0 year=0 cursor296, 296 districts and 25,000,000 model persons, zero events. This release **must not create/reimport/reseed, reset, migrate or bootstrap that database**. Prior physical identity and readiness need read-only reconfirmation by coordinator before activation. The release expects exactly five extra bindings in addition to unchanged existing metadata:

- POP_NATIONAL_DB: existing dedicated isolated D1, physically distinct from all other existing bindings;
- WORLD63_POP_NATIONAL_ACTIVE: literal `isolated-national-pop-v1`;
- WORLD63_POP_NATIONAL_ID: literal `world63-national-pop-v1`;
- WORLD63_POP_NATIONAL_EPOCH: literal `synthetic.pop.national.v2`;
- WORLD63_POP_NATIONAL_UID: authorized dedicated ordinary QA account's verified private stable ID, supplied by secure existing production account workflow, never put into repository.

Authorized dedicated QA3 official acceptance remains pending secure sign-in and exact-release queue; the route must be hidden from other role IDs and not broaden account scope. At official protected /occupation-national-pilot verify initial25M/296/38172 plus coverage zero, start next synthetic year and advance just one district, refresh persisted state in same authorized account. These are intentional isolated synthetic transactions only; not formal NPC/payroll/credentials/assets, not a change to real world clock. Do not use any official database or other trial resources in fixture tests. Do not mark actual formal appointments or full 25M named population complete.

Rollback before any v2 step is the exact prior active Worker with previous original bindings; after v2 has started, disable route if needed and retain the dedicated D1 state for reactivation of this same v2 runtime, never invoke older v1 to advance or reimport. No formal site deployment, traffic or production data change was performed in this candidate task.
