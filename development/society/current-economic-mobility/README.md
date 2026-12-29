# Current economic / family mobility opening scenario (#1410 and #1413)

Source-only, independent change. No route, scheduled job, deployment, migration,
database manipulation, rights allocation, wallet, account or world-clock mutation.
The handler must be called by a trusted server owner with the existing
`readFormalProcessedClockContract`, an appropriate readonly formal DB, original
C38 uncompressed bytes and proof. No client-controlled clock, SQL or inputs.
Existing #1413 actual household purchase eligibility (closed real income period,
household membership, licence, parking, inventory, funds, etc.) stays unchanged.

## What is enabled

- Immediately create a **prospective** 4-game-hour model planning frame using
  current committed elapsed world time, even if only one simulation ms has
  elapsed. The horizon is not a booked trip or a committed event.
- Reuse the SHA-verified original 25,000,000-person / 13,227,834-household C38
  projection at all 296 districts and 63 cities. The conditional car-demand
  weights are the original #1413 GUS/Eurostat area-score offsets (national
  group reference means, not a new local fit).
- Separately count matching formal initialization table rows through the original
  formal-initialization owner joins/revocations, pinned to the same current
  world head. Explicitly recognize the currently used
  `explicit-approved-national-range` scope. Read-only aggregate: no resident
  identifiers or per-person keys.
- Re-read the authoritative head before return. Fail closed on committed
  cursor/version/epoch changes, clock revision changes, invalid coverage or
  mismatched model source. Opening scenario doesn't depend on a 30-day history.
- Actual wages, registered/owned/leased vehicles, bank balances, formal jobs,
  housing occupancy, trips, cohort vehicle demand and cohort households remain
  unknown/null. Model household demand is not allocated to the 600k cohort and
  must not be used for any ownership registration or wages/ledger writes.

## Validation

Baseline integration commit: dcf5642eff4f8f3c0ed7d1c6c9c78e564a242533.
Reused C38 income source blob 3b7bdc9877f44948f4871bdb2459c143c5722f28;
compressed projection blob 9ff94c9e364f6784fec287cabdea08da65304a18
(raw SHA256 284e23a29802487885af6347a95f7be4fdce675bd94cfd39050e87c936602dd9);
proof blob fc24070d79d896eb36e6b7b86ad608c9a4ff462d; reference calibration
blob 3e35034a03b682394b2b1c37e87ed3047a2dc23a; original generated index
blob 81fdb07f4300e40b34d92f268e40cb0b1389af31. Static source verified in
local Node 24.24.0 against these same blobs.

```sh
node --test development/society/current-economic-mobility/current-plan.test.mjs
```

5/5 isolation tests pass (Node24 Native SQLite; synthetic in-memory rows,
all 5 revocation tables, exact committed head pins, malformed and absent or
duplicate coverage, no 30-day dependence, changed clock/authority/proof,
pause/lag without authorization). No runtime website integration or official
website acceptance claimed.

Read-only Cloudflare D1 aggregate observation, 2026-12-29 06:37 UTC:
active R896, formal world head 6586, processed cursor 1805032947157, actual
explicit-range counts matching original SQL relationship predicates:
296 districts, 1,322 partitions, 600,000 selected = 599,999 initialized +
one reserved overlay; 460,601 adult initialized records.
This is matching table-record count, not individual partition bitmap/hash
reverification, actual activity, household membership, legal assets or
a count of visible actors. The separate local adapter read succeeded using
these aggregate rows and a synthetic matching head contract; no production
runtime activation or actual activity evidence. No raw production rows are
included in the repository.

Model expectations at national scale: 3,537,090.802 no-car households,
6,140,489.396 one-car households, 3,550,253.802 two-or-more-car households;
13,240,996.9996 expected vehicles if the last group is capped at two.
These are modeled household demands, not existing vehicles, actual registered
stock, actual driving or actual cash. No simulated history needed.

## Remaining integration

A trusted owner can connect the reader to the already-shared current formal
clock/DB and existing C38 source loader without touching other endpoints.
Connect downstream activity/traffic consumers only as planning signals. Formal
car purchase, roster, commuting, possession, bank and actual income require
separate authoritative evidence. Existing production routes and permissions
are deliberately unchanged.
