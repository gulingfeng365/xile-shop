# Full C38 population theoretical identity audit (read-only)

This is not an activation or an estimate of employment, activity, voters, or new formal registrations. It independently checks the full 25,000,000 theoretical generated CID domain associated with the existing epoch and the full historical C38 allocation, which covers any eventual chosen admission subset. At the audited historical world snapshot (version 3591), the formal policy was 600,000 admitted; existing identity/asset/permission records were not rewritten. These figures are not a claim about current admissions, resident activity, or current production state.

## Evidence archive and safe checks

This is the historical aggregate result from [#732](https://github.com/gulingfeng365/xile-shop/pull/732), preserved after the comparison in [#1090](https://github.com/gulingfeng365/xile-shop/pull/1090). The earlier scan code and reproduction material remain on their original historical branches. They are deliberately not installed in the integration branch by this archive; there is no authority to obtain a private source or rerun a full identity scan.

The accompanying JSON contains only aggregate counters, schema labels and digests. For offline regression, compare that JSON against the existing aggregate append-preflight evidence, and exercise the original family planner comparison against synthetic occupancy fixtures only:

- `node --test tools/world63-historical-identity-evidence.test.mjs`
- `node --test tools/world63-pop-family-admission-current.test.mjs`

Neither test reads an identity catalogue, a private source, or a live database. The historical proof cannot establish current world state or authorize any population admission, materialization, salary or other write.

## Actual result

Both full native scans passed. CID 25M, 0 full/prefix duplicates, 0 unexpected pre-existing namespace collisions, 1024 runtime samples all equal, 161.438s, 297224 KiB peak RSS. PN 25M source persons, 500 shards, full 25M inverse mapping with zero duplicates or errors, old 600k preserved in all 296 districts, 468.638s, 213628 KiB peak RSS. Actual live snapshot before and after unchanged: 6 independent legacy namespace rows, 4109 source rows/10 other CID-bearing sources; 0 generated materialized/alias, world3591, policy600000, range hash unchanged. Only aggregate hashes and counters are saved; no private source catalog, list, individual CID/PN, or credentials committed.
