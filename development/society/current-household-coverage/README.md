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
