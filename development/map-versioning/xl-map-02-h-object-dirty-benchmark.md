# XL-MAP-02 H: exact candidate dirty district and full overlay oracle

Local candidate-only measurement; not normal world regeneration, actual road
construction, legal relocation, or Worker/D1 load.

The original A fixture reads the existing map to obtain 252 stable original
development-site objects, covering 63 cities, and the actual 296 district
manifest. It includes the exact original F visual evidence. One additional
case uses A's explicitly isolated proposed one-unit stop-box shift for an
existing source site (test geometry, not an authorized change). A third
case combines these separate district edits. No invented original ID,
production rights, or player save is created.

Run with the exact composed A source:
```sh
CITY_NATIONAL=1 XL_MAP_A_DIR=/path/to/development/map-versioning \
node development/map-versioning/xl-map-02-h-object-dirty-benchmark.mjs 5
```

For each fresh store, measure initialize, plan, validate, stage, replay, archive,
restore, and independent complete overlay-index rebuild from the same explicit
source records/candidate records. The latter is an oracle, not the old
production map generator. The complete rebuild revalidates every source
record; a prepared store can reuse already validated original records, so
the absolute timing difference is **not** a controlled old/new optimization
ratio. Every current/rollback district (296) and original object (252) is
independently compared against the full overlay rebuild and original source;
the candidate digest, stage effect, rollback digest and archive digest must
remain exact across all repetitions. Stale snapshot and incomplete dirty
district declaration must be rejected with zero created stages.

## Observed local baseline

R860 integration source `6d651164aeb67826f331bd37f3abf4960bc067cc`; A
`7b741ee616df122b0149c4b81238fe1774a94d7d` (original geometry R850
`df9f7d64ef055fa51ee71226381734b749f8b79e`). Source snapshot wire digest
`7923a673d10fd5cf12b0431e6e618e7cdbec18cf4fc06031d4011e7e0988f654`.
Five fresh candidate stores for each of three cases, 15 exact positive cases in
the final run; both negative controls refused, no partial stages. Single-case
smoke also passed. All 296 district and 252 original-object pairs were checked
per case. Candidate digest equals full overlay oracle and old untouched
district wire data remains identical. Median ms below:

| Scope | Changed / unchanged districts | Store init | Plan | Validate | Stage | Complete overlay rebuild | Restore |
|---|---:|---:|---:|---:|---:|---:|---:|
| Original F visual only | 1 / 295 | 176.08 | 10.75 | 4.63 | 4.79 | 170.60 | 173.68 |
| Isolated one-unit existing site proposal | 1 / 295 | 180.00 | 6.76 | 7.71 | 7.82 | 177.25 | 188.51 |
| Combined independent districts | 2 / 294 | 171.93 | 5.68 | 7.65 | 8.08 | 167.70 | 178.21 |

Candidate snapshots, same across all repetitions:
- Visual `3e0f47b9bf17e9462b0a36e6ef98c990cf76cbf6b404054ded11f8de2a672426`,
  6,802-byte candidate archive.
- Proposed site `36787e5795b179b93c06cd71de52be622a97943b4ff62345123559242ca00097`,
  6,151-byte candidate archive.
- Combined `73f8e10d501099d63e90166f5b17e2da0fcde2b7e7f7af4852cfe2c6dc43a068`,
  7,670-byte candidate archive.

Whole-process peak RSS on the final repeated run was 557.2 MiB, including the
actual map fixture, repeated full oracle builds, benchmark and restore.

## Important current limitation and next optimization

A's `computePlan` currently calls `buildSnapshot(ctx,[...objects.values()])`
for each plan/validate/stage/replay. That routine walks the in-memory candidate
overlay and recalculates all 296 district index rows (including untouched
districts); this is **not** a national physical map regeneration, but it is not
yet a truly dirty-only overlay index computation. Its outputs were verified
unchanged for all non-dirty districts; this benchmark is the reproducible
digest oracle for a future owner-A optimization to recompute only dirty
district rows and preserve the same canonical whole snapshot digest. No claim
is made that this work changes the candidate planner or accelerates production.

## Independent A37 dirty-only revision (same original fixture)

A37 `47346d663a8556f8a534410cfc0eeedd870d939f`, current integration source
`45230cf13b27ed1fe518b0d9fd90a7d55d02f721` (eight new unrelated upstream paths,
original geometry unchanged). Same canonical source digest and same three
candidate and archive digests as above. Two independent five-repetition
series (15 cases each) matched every original object, each of 296 district
outputs, dirty declarations, rollback and complete overlay-index oracle.
The updated H harness additionally checks the new per-plan diagnostic
counters after plan/validate/stage/replay/restore; older A source remains
supported but reports null diagnostics. Exact one-case-per-scenario old
A smoke also passed. Current actual dirty layer/index computations are
1/1, 1/1, and 2/2; reused districts 295/295/294, reused layers 591/591/590,
and one global canonical snapshot digest each time. Stale and incomplete
scope remain denied.

| Scope | Previous H plan/stage median ms | A37 first H series plan/stage ms | A37 final diagnostic series plan/stage ms |
|---|---:|---:|---:|
| F visual | 10.75 / 4.79 | 3.50 / 3.10 | 5.96 / 4.58 |
| Existing-site proposal | 6.76 / 7.82 | 5.60 / 5.30 | 3.90 / 3.44 |
| Two districts | 5.68 / 8.08 | 4.59 / 3.34 | 3.78 / 3.76 |

These are same fixture, different run times/shared local compute conditions;
timing varies, not a formal latency target or a production speedup. The
deterministic work counters and exact unchanged outputs do validate the
dirty-only overlay index improvement. The global snapshot metadata digest
still serializes canonical whole metadata for compatibility; ordinary
world/geometry, traffic and real servers remain out of scope.
