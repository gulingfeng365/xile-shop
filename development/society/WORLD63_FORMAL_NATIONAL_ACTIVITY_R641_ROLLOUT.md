# Formal nationwide activity rollout proposal (R641 prospective)
Source-only; no deployment, production migration, real clock mutation or activity activation is authorized by this document. See `tools/world63-formal-national-activity-r641-rollout-proposal.json` for exact immutable evidence and module maps.

## Exact source state
- R640 verified source snapshot: worker 682 / 100% traffic, 30 modules, 63 bindings (see #973 source recovery). Recheck actual live version, hashes, physical XILE_DB, bindings, release lock and backups before any production operation.
- Prospective R641 closed #968 qualification source → #972 initialization OFF → #970 clock OFF → #971 activity OFF: exact main SHA256 `a3d0a51af682972ae39ff17c766b0c6a495185a6c9bba034934970a382044814`, 5,453,564 bytes, 34 modules / 63 bindings. All earlier modules/hash maps in manifest; no cron or binding changes. This is a **source-only composition proof**, not deployed.
- R640 fallback without #968: final OFF composition `7523d8ce030b650c1d565b32e1ed8ae8d1b953f4bbfb1023980e7afceeba076f`, 5,451,021 bytes, 33 modules / 63 bindings.
- Activity runtime 438,195 bytes: `1b3d13fe0ee2054c616921647fd71db0754617e75a38c94ca7fdfc4b6c2293dc`. Exact unpacker and 11 parts are in #971. #970 inspect is a read-only contract; its writer/cron remains independently OFF unless separately approved. It will reject stale/paused/unverified ordinary processed clock, so actual ordinary elapsed processing is still needed before activity ticks.
- Packed activity owner D1 512 fixture and #967 30,719 actual synthetic actor activity receipts already passed. Historical immutable #972 verifier passed locally. Exact integrated synthetic packed init + clock + activity fixture **passed 1/1 after executor recovery (126.36s)**. All three recovered artifacts independently SHA256 matched the published manifests. In actual native Workerd D1: exact scope 600,000 / 1,322 partitions; 1,536 eligible; 1,535 initialized (one existing canonical reserve); 1,535 distinct activity actors after ordinary synthetic cursor advanced two game hours; three durable ticks; 11,052,000,000 person-ms, duplicate none. Clock writer OFF and never invoked; four synthetic canonical member rows and all other fixture domain tables preserved. No production writes.

## Verified schema-only compatibility
Reused the actual read-only production metadata from #973, SHA256 `9186204d69c1c0f18e450c7fcb0aab35574d1162c6655f7734a7ae733a13fdfb` (78 existing SQL objects, 19 table declarations). No production identity rows or person source data copied. Native Workerd/D1 test: combined #966/#972/#971 33 additive objects, forced combined rollback and separate activity migration rollback, 22 prerequisite objects then 11 activity objects, existing DDL unchanged, four entirely synthetic canonical member sentinels preserved, all new activity/init tables empty after schema application. Actual read-only canonical member aggregate was 4; these actual rows were NOT copied. Reverify metadata and aggregate immediately before an expressly approved migration.

`MINIFLARE_MODULE=<existing local module> node tools/test-world63-formal-national-activity-schema-clone.mjs <actual-schema-only-json> <repository-root>`

To reproduce the passing integrated fixture with the independently verified unpacked artifacts (use #972, #970, #971 exact runtime hashes):
```sh
MINIFLARE_MODULE=<local-Miniflare-entry> \
INITIAL_SIMULATION_CONTROL_RUNTIME=<verified-#972-runtime> \
FORMAL_WORLD_CATCHUP_RUNTIME=<verified-#970-runtime> \
FORMAL_ACTIVITY_OWNER_RUNTIME=<verified-#971-runtime> \
node --test development/society/world63-pop-national-activity-rollout-native.test.mjs
```
The fixture's world cursor change is synthetic and deliberately does not invoke the #970 writer. It cannot prove actual production world processing.

## Scope and acceptance
Exact disjoint prior 32,256 + new 567,744 = 600,000; 63 cities / 296 districts; 319 windows / 1,322 receipt partitions, at most 12 partitions per activity wave, required minimum 7,200,000 committed simulation milliseconds per applicable actor. Qualification, state initialization and actual durable activity counts are distinct. Canonical overlays remain their owners' authority and are excluded from baseline simulated activities. No real employment, attendance, location, residence, purchases, balances or title rights are conferred by activity.
1. Before any production work, verify release lock, backups, actual D1 schema and canonical member aggregate. Obtain separate approval for #966/#972 prerequisite schema (if not installed) and #971 11-object activity schema, exact release including default OFF, then bounded activity authorization. No automatic approval from published source.
2. Run authorized qualification to exact 600k and initialize state using the explicit prior/new range job. Close prior writer scopes. Verify immutable job row, deployment artifact, all exact receipt/state hashes and no unresolved initialization waves.
3. Only then build activity proposal using real approval receipt, physical database hash, canonical pins, initializer job ID, exact range digest, source-observed clock; start bound must not exclude any initialized cursor, end bound must allow required two hours per actor. Real-time scope expires within six hours. Clock readiness is independent; no unauthorized clock reset or enable.
4. On authorized activation and official route, verify counters start from actual persisted state. Execute bounded eligible activity waves using current processed world cursor. On unknown write outcome stop and reconcile durable receipts; never claim a retry or duplicate as new actor. Close scope on completion, expiry, failure or authorization withdrawal. Status reports current distinct committed activity counts and minimum-duration actors; no proof of physical presence.
5. Keep production world, players, accounts, assets, house/lease/occupation/attendance/wages/transactions and existing canonical member ownership unchanged. Full 25M remains a separate much larger scope, not implied by approval for this 600k.
