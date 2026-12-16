# CITY R2 · Single-district Place and occupancy acceptance

## Baseline and fixture

- Code branch: `team/city-v1` at the prior PR #22 head `18a4a7a2ab59ecf1ef0d79001f556afff71e421f` before this report-only commit.
- PR: [#22](https://github.com/gulingfeng365/xile-shop/pull/22), base `integration/xl-01`, open/draft. No review is recorded. This report is isolated acceptance evidence, not a merge or release.
- Selected district: `YD-QL-04-D01`. Its stable ID is present in both `design/world/regions.json` and `site/city2d-territories.js`; the reference row reports 1,625.090 km² and 84,149 residents. Those are candidate geography/population values, not a count of completed buildings or occupants.
- The current Place projection receives city-level settlement IDs from City2D construction records. It does not yet map completed Places to this district's stable ID. The synthetic fixture therefore checks existing identity and address behavior without claiming that a particular real building is in this district.

## Verified in the isolated branch

Commands run from the repository root:

```sh
CITY_NATIONAL=1 node --test --test-concurrency=1 tools/city2d-room-links.test.mjs development/society/places.test.mjs tools/city2d-works-lifecycle.test.mjs
CITY_NATIONAL=1 node --test --test-concurrency=1 tools/national-works.test.mjs tools/national-schools.test.mjs tools/city2d-facades.test.mjs
```

Results: **12/12** Place, room-link and lifecycle tests passed; **13/13** national works, schools and facade tests passed.

The tests verify that completed work publishes a Place while pending work does not; demolition exposes a transitional state and then a removed tombstone; rebuild assigns a new building ID and retains the old record; floors produce stable `roomKey`s while preserving legacy `plotId:floor` addresses; room entry/exit returns to the prior address; and a paired road closure can be restored. Unknown capacity and occupancy remain unknown.

## Not accepted yet

- No persisted resident-to-Place occupancy record or migration event exists in the CITY branch. `development/society/places.mjs` projects Place state; `development/society/works.mjs` does not migrate residents on demolition/rebuild. PR #23 at `612d8cbc` has no resident move-in/move-out consumer in this interface.
- These tests do not prove one-time occupant migration, dual-read of persisted old room keys, offline retry, or rollback of resident state and funds. SHARK-02's Actor/Receipt contract and LIFE's migration consumer are not yet available; the task also depends on GEO's stable crosswalk and MACRO's district Demand.
- The 12/13 tests establish local compatibility only. They do not demonstrate a completed Place or a resident living in `YD-QL-04-D01`.

## Disposition and rollback

R2 acceptance remains **waiting on dependencies**. Do not mark CITY-P001 closed or treat this report as integration acceptance. After the GEO/MACRO/SHARK/LIFE interfaces arrive, rerun this district with a versioned Place, a synthetic legacy occupant, duplicate migration events, offline recovery and failure rollback.

This report-only change writes no save, geography, database or production state. Reverting its commit removes the report without a data migration or runtime rollback.
