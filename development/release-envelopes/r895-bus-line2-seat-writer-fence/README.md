# Line 2 exclusive same-database seat writer candidate

Source-only. No production DDL installation. This does not assert exclusive external seat coverage. Existing original boarded/released rows remain untouched; migration requires explicit review of existing data and actual original source. The candidate accepts only an explicit native isolated scope with exact owner hashes.

Acceptance uses the original SQL integration fixture in PR #1641 at head 5dc5faad8a44f9226e91b18879a531ed658049f8, with FENCE_SOURCE pointing to this module. Its original bus DDL, exact #1624 grant consumer/candidate DDL, #1638 board issuer, original #1524 bus/Handoff SQL and fixture-only six source inputs are independently pinned.

Run (after exact dependency checkouts):

```sh
FENCE_SOURCE="$(pwd)/development/release-envelopes/r895-bus-line2-seat-writer-fence/seat-fence.mjs" node --test development/release-envelopes/r895-bus-own-recovery/test.mjs
```

Normal original atomic boarding and release continue to pass, but a direct attempt before a matching reserved grant, direct release, seat identity mutation, deletion, cross-line INSERT OR REPLACE and UPDATE OR REPLACE are denied. An unrelated line3 insert with distinct identity is not blocked. No fares, player or NPC official writes. Native integrated fixture 1/1 passed (0.454s). Other original test #333 was separately run 1/1 in the same session.

Exact trigger installation can be verified read-only; the result deliberately says externalCoverageVerified=false. A known same-DB writer fence is necessary but separate from complete actual external/cross-owner occupancy coverage. Production current D1 lacks all ordinary bus seat/issuer tables. Before actual activation need correct source owner manifest, current roles and true foot/handoff, exclusive routing with no parallel writer across other databases or UI, complete six source watermarks, actual seat owner evidence, and approved migration + official validation. Never make a seat proof by taking an empty table or a fixture as actual coverage.
