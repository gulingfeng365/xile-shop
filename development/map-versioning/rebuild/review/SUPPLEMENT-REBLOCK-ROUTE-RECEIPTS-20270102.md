# Supplemental two-block source route receipts (#2461)

Actual signed #1651 parent manifest `306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27`. The 613-institution unsigned draft inventory `834864ccffb141da3cb89f34d35af7344c136ee78ebfda15b6d802124377e94e` is exact #2461 output. Earlier V3 inventory `f5f2c8a1e5db01661b1a7594c65fc58544123ac57373d9fe1217d5cd92f0c14c`. Additional source report manifest `a475fd1be411a3e2df19b3b8efeead7cafb350064e84bae479d895f908e655a8`. The new route review checks all actual raw bytes and review digests; recomputes the original split source owner's full per-shard measured impact and maps each original compact allocation to its exact new native part count/serial ranges. 269 unchanged candidate/review byte pairs inherit earlier route evidence; 27 actual changed shards are the only route replays. An original 296-shard public reference scan examines changed-district extents only; this is not a rerun of all old route tasks.

Actual source Node run exit0: `e5e9b389b0fc0a0f417032dd4ac0f904f27b97b221354f0741d29a9729bc317d` full returned receipt SHA256. V2 original 3 district regression still SHA `858761f53df8693b2545e6df42bd2dfdfbf4dba513964e4b8cf3187a1c5728e5` (520 / 432 / 88), exact unchanged. Two actual tampered split-reference negative checks passed (serial range mutation and native part digest).

| 27 changed districts only | receipts | narrow verified |
|---|---:|---:|
| measured door access | 1,809 | 1,809 |
| original/new ring streets | 6,942 | 6,216 |
| regional metro access and immutable schedule | 212 | 212 |
| urban metro home connection | 236 | 223 |
| shopping route | 130 | 127 |
| shopping household | 5,433 | 5,128 |
| rail line (owner required) | 34 | 0 |
| yard (owner required) | 382 | 0 |
| bridge | 19 | 19 |
| settlement walk pair | 5 | 5 |
| protected terminal | 2 | 0 |
| shopping walk | 2 | 2 |
| **total** | **15,206** | **13,741** |

1,465 remain unverified. All 27 original narrow rail gallery clearance checks passed; this does not certify the 416 rail line/yard records or actual operations. 9,664 parking geometry changes; no occupancy or rights. 38 original source corridor contacts require their owner; no known other-district reference contacts or regional bus bound contacts in this scan. Do not add counts from these 27 combined replays to the prior full 287 counts without first removing the old replaced per-district receipts.

30 original allocations have 60 exact native parts. Actual first example YD-BC-01-D01, original compact block index 707 with original serial [5623,5631]. Native candidate 707 has [5623,5629], 6 same original lot IDs and 8/8 candidate ring street receipts; candidate 708 has [5629,5631], 2 original lot IDs and 14/14 candidate ring street receipts. Shared ring IDs are deduplicated in the route ledger. New native part geometry, street-context and IDs come from original `readBlock()` and actual measured source digest, not a fabricated post-split original array index.

**Not activation-ready.** Candidate 13 city-home, 3 shopping-route and 305 shopping-door failures need original host/road/access repair. Existing #2462 five lost station hosts remain independently blocked; further affected stations in the 27 must be reviewed. Formal route/asset owners, full original compat and topology survey, actual operating service and website acceptance remain required.

Reproduce without game: `CITY_NATIONAL=1 node development/map-versioning/rebuild/supplement-reblock-route-receipts-check.mjs EXACT_SIGNED_PARENT EXACT_PRIOR_UNSIGNED_DIR EXACT_SUPPLEMENTAL_UNSIGNED_DIR`. No signed/production data, route IDs or legal claims changed. This is static source evidence only.
