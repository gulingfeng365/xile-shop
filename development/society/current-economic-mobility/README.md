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

## Existing-owner attachment interface (no handler registration in this PR)

`owner-attachment.mjs` exports a server-only adapter, not a new route. Construct
once by the sole integration owner (existing protected owner module) and
keep it private. The integration owner can import the existing original proof
JSON; compile uses its precise canonical SHA256
179ce32a3150e99b8fe10bf89fd7e0c5f469602275759a5ed76a38afde6668d9.
Illustrative integration pseudocode, all pre-existing role/bridge/clock checks
remain in place:

```js
const attachments = createCurrentMobilityOwnerAdapter({
  authorize: authorizeWorld63,
  readProcessedHead: env => readFormalProcessedClockContract(env,{readClock}),
  readIncomeSource: async (env,request) => {
    // Reuse this exact request's prior readIncome result when available;
    // otherwise call the same existing owner C38-bridge reader.
    const {c38Summary,incomeEncoded} = await existingReadIncome(env,request);
    return {c38Summary,incomeEncoded};
  },
  proof: originalC38Proof
}, currentMobilityReadAuthority);

// In existing national-statistics owner ECONOMY section after its existing
// owner-only gates and valid readStatisticsReport result. Don't change
// selection, report or authorization. Append only if non-null.
const current = await attachments.forStatistics({request,env,actor:user,report});
if(current) report.currentMobilityModel=current;

// In existing authenticated self household owner, the original private
// WeakMap life guard is still checked by the enclosing handler, including
// its final authorization and sameCurrentHouseholdReadLife recheck.
const national = await attachments.forHousehold({
  request,env,actor,self:data,verifyOwnLife:sameCurrentHouseholdReadLife
});
if(national) data.currentMobilityModel=national;
// then original final auth/life recheck and original JSON response
```

Statistics attachment accepts exactly GET
`/api/world/world63/society?feed=national-statistics&section=economy`, verified
same-origin, national map mode and the existing station-owner identity.
It rejects a changed report head, changed authority, wrong C38 source, stale
clock, invalid scope. Result has fixed max 296 district aggregate records,
one formal initialization metadata aggregate query and two current clock/head
reads, never enumerates persons or a 25M source population.

Household attachment accepts only the protected existing exact authenticated
self GET without housing view or query; calls existing private
`sameCurrentHouseholdReadLife` on the exact returned view before and after.
It does not read cohort/household rights or financial SQL, does not expose
cohort totals, districts, private fields, actual cash or other people.
It returns anonymous national model estimates and elapsed-time anchor only.
The original self response remains untouched; it is the enclosing owner's
responsibility to preserve existing selectors and original final life guard.

Both methods return null on unavailable data/racing changes, so the original
valid report can continue. No shared production entry, response routing,
binding, migration or authorization modified. No new frontend endpoint.
A statically verified model factory is cached only by immutable archive.
Each invocation independently verifies authority and source/clock; no user,
DB handle, formal head, cohort count, private report or self data cached.
The immutable archive uses actual existing
`pop-formal-income-runtime.readIncomeAggregate` rather than requesting another
copy of 25M identities or decompressing another archive in the same process.

Additional isolation 6/6 tests (11/11 combined) exercise the actual repository
packed source and original `readFormalProcessedClockContract` on synthetic
clock/db, authentic route selectors, owner-only vs ordinary self, cross-origin
and POST rejection, changed report/head/roles/identity, invalid source, proof
and authority. Original packed income blob
b3764c12fb36a46118c9c7048c1c933aa4d416fa, formal processed clock
3f8822abdcf10082490b17146a93eafefe3c5192, household economy owner
de000eb447faf95788de8cf6517a00cabc909ba2, statistics owner
b02cf0f0a969fbe83c331f93b8a97d30d481b5e9 were verified same as the integration
baseline in the local source. No active website role, credential or private
transaction was used in these tests.

```sh
node --test development/society/current-economic-mobility/current-plan.test.mjs development/society/current-economic-mobility/owner-attachment.test.mjs
```

Original adjacent regression run: household-economy 3/3 and existing C38 read-runtime 1/1 passed. The original statistics-runtime suite stopped during import on `world63-pop-formal-local-scene.mjs:32` with `formal-scene-polygon-baseline-mismatch` in the pre-existing local source tree, before the statistics assertions. This candidate alters no scene/geometry files; the sole integrator must rerun the original statistics suite on a complete exact active map baseline before any shared route integration. New independent attachment+planner tests all 11/11 passed.
