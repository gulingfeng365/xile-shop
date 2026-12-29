# Current 25M household evidence coverage (v6590 sealed opening, formal heads)

Independent owner-only read adapter; no router or deployment changes. Integration must instantiate `createHouseholdCoverageReader` with the already authorized #1630 owner opening reader, existing formal committed clock reader, and current owner authorization. Optional `readIncomeSource(env,request)` returns the same verified C38 summary and packed projection as the existing income owner. It uses original archive verifier and never returns raw rows or identities. Do not accept any dependency, selected district, or opening view from a user body. The optional attachment is null on scope, seal, clock, table, or invariant failure; preserve original report.

- Current #1630 opening is sealed v6590; it is **static** and not actual continuous activity. The current report head and before/after committed clock must agree.
- Housing comparisons cover national/district model household and population counts vs registered units, verified sleeping places, and assignment records (single vs multi). A coverage gap is missing *recorded registration evidence*, not a claimed actual shortage or vacancy. Actual tenancy, ownership, and current occupancy remain null.
- Vehicle counts distinguish actual checkout receipt records and most recent time-valid parking evidence from fleet size/parking capacity/actual trips. No purchase/assignment authority.
- Optional verified historical C38 income reference covers 25M population, 13,227,834 households, six income groups, single/multi households, reference Gini and S80/S20 and affordable rent model budget. Historical projection ≠ current wages, real rent, or ability to purchase. Current formal/model realized incomes remain unknown.
- Housing and vehicle evidence are independently read aggregates at the same observed formal clock, not a cross-domain transactional snapshot. For deciding actual eligibility/purchase/assignment, use existing formal owners #1413 and housing authorities, not this adapter.

## Evidence

Node v24.24.0, Native SQLite 6/6. Existing #1630, C38 projection, and verifier blobs on branch base exactly match local test dependencies. Native test intentionally covers scope, stale clock, changed seal, before/after guard, actual archive verification, revoked source summary flags, missing formal tables, malformed counts, no private row output.

Read-only actual active formal D1 aggregate preflight 2026-12-29 (UTC+08), committed v6642/1805056818283 unchanged before/after:
- 19 of 296 districts have recorded housing units; 1,575 registered units and verified sleeping places.
- 2 assignment records and 2 assigned members, both single assignments.
- 0 formal household vehicle purchase records and 0 currently time-valid latest parking evidence records.
- National opening is 25,000,000 / 13,227,834, hence 13,226,259 model households not represented by recorded registrations (not housing shortage).
- No writes, real user/identity detail exposure, schema modifications, financial claims, new workload, worker or production deployment. Official browser acceptance is **not performed**.

Run: `node --test development/society/current-household-coverage/reader.test.mjs`.

Integration owner can include optional adapter in the same existing authenticated owner economy report without new route, binding, or result creation. To avoid repeated R2 reads if the report already invokes #1630, instantiate the existing owner opening reader once per owner request and reuse a trusted server-only same-request closure; never cache across authorization/clock/request.

## Exact permanent owner-report integration, 6d7fbd41-889a-44e2-8f30-68c99e2ddd4f

`compose-permanent-coverage.mjs` validates exact four currently deployed module hashes plus exact candidate GitHub source hash, uniquely patches existing opening-response branch and existing economy DOM panel, then reverses each replacement and compares every original byte. The anonymous opening panel and population path are preserved. It retains the existing already-verified opening in a trusted server-local closure, runs the adapter only after the owner economy report has succeeded, keeps original report and opening on error, and has no default map request change/new binding/schedule. Optional historical C38 source uses exactly the existing owner source-read callback, not a new data authority.

Computed directly from live Cloudflare content/v2 read only:
- worker.js original 8eaf10c330762a77c7f79b56086ecac9ac826b8404f36875eec75d5a12e9c8f4 → 222a9d4d3d25f2b9181b9f28b01faef75567013540bbd3de812e2c9766942098
- world63-statistics-runtime.mjs original 7b64dcde4eb6979aa91ac4494ffd6c35f9c5bb346dbb8e1ed7f90f88f88dd5f1 → 5e7d60aac5a957d399ced2612570feb89b66e52e88726afeccd4d7453295a34e
- new current-household-coverage-reader.mjs f47f680ede60a3b05a00b718f007a058cbb6400bed6dc8e07516449eb505eb19.
- Independent source input reader.mjs exact SHA 7b86fe912b55eccdbc9666e0c2aa0b2746acfa288cd890fa2011e7afd8f4be79.

Actual Workerd/Miniflare isolated HTTP 12/12: independently read official remote storage closure 0e23f5cd… (exact full hash), mounted actual local source manifest and hash-verified district gzip plus original C38 packed archive in isolated emulator. Native SQLite 6/6 and VM owner panel tests 3/3. Two R2 GETs total for owner national statistics, two additional isolated D1 aggregate SELECTs, no new map reads; ordinary / cross-site / wrong query / method / section paths zero DB/R2 reads from this feature. Explicit D1 error and clock-changing scenarios retain original opening. Optional C38 source may incur its existing verified bridge read; do not conflate with the two new coverage queries. Fixture only, no official website acceptance yet.

Run isolated HTTP test with `XILE_OPENING_FIXTURE_DIR` (existing verified local source), `XILE_OPENING_CLOSURE_PATH` (verified independently obtained closure), optional `XILE_MINIFLARE_PATH` (existing local Miniflare ESM path) and `node development/society/current-household-coverage/reader.workerd.mjs`. No fixture data uploaded to GitHub. UI test: `node --test development/society/current-household-coverage/coverage-panel.test.mjs`.

Official verification for integration owner, after exact candidate deployment:
1. On the existing authorized site owner session, open the statistics bureau economy section. Verify prior national anonymous 25M opening panel still exists, same manifest hash and static labels.
2. Confirm novel household evidence panel reads current committed head, model household totals and actual registration/assignment counts (do not require obsolete v6642 exact counts if new legitimate evidence has appeared); current occupancy/rent/ownership/vacancy/actual shortage remain unknown. Vehicle receipt/parking evidence is not physical fleet/capacity.
3. If verified historical C38 bridge remains available, six income groups, single/multi households and calibrated Gini display with historic reference, no claim of current wages or current rent. Otherwise show archive unverified.
4. Ordinary-player economy or unrelated map/default pages show no privileged attachment nor new request. Check original economy response still works if new optional read unavailable. Check existing statistics route/headers and exact active version, preserve original binding settings/cron. Rollback by prior full version if necessary. No clock mutation, arrears settlement or asset writes required.
