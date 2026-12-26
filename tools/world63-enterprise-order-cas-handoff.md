# Enterprise order conflict: R486 read-window + bounded CAS retry

Exact official artifact main SHA256 `a9215692ca453c66a232ccd8bcb606635d1a9e6994e24a30e03ac30ff478c5e5` / Git integration `6b24163740acf4531de2b96de1cfbb6be2e3a3fe`.

## Causal evidence and boundary

- R486 processWorld reads the full world snapshot, applies existing authoritative clock, reads request receipt and position, calculates enterprise order, then posts a transaction using version+1. The SQLite `society_guard` trigger rejects `NEW.version != current version+1` with `society_conflict`. This rejects the entire old snapshot; failed commands cannot debit production balances or inventory.
- In R486 only exhausting the five-attempt conflict/UNIQUE or receipt-version retry loop throws 城市繁忙，请重试. Production version 3224→3241 during two failed attempts is consistent with competing commits; **no per-attempt production log is available**, so cannot prove which error each real request encountered.
- Candidate only targets enterprise/order: overlap two independent initial reads (authoritative clock and world snapshot); if clock precedes snapshot, sample again through existing canonical clock source. Do not prefetch or cache receipt or desk presence. All authoritative reads and business guards remain in place. If `society_conflict`, use bounded randomized backoff + up to four additional attempts. Never broaden attempt budget for other errors or actions. Original five attempts remain, maximum nine; do not START attempt 6–9 once 24 seconds elapsed (started attempts are not cancelled in the middle of a transaction). Continuous contention can still legitimately reject. No in-process fake locks or bypassing a trigger.
- No changes to SQL, individual entities, inventory, booking, user role, clock storage, authorization, price or bank ledger. Each retry recomputes from current head, and original command request ID stays unchanged.
- This touches the global CAS execution path. Even though scoped to owner order and no migration, this is **high sensitivity**: require scoped review/authorization before production deployment, test on a dedicated account with independent release lock, verify no duplicate order and unchanged player bank account. Never bypass QA or deploy as routine UI fix.

## Repeatable exact artifact verification

`CITY_NATIONAL=1 XILE_R486_MAIN=/path/to/exact-R486-main.mjs node --test tools/world63-enterprise-order-cas.test.mjs`

Keep the corresponding existing pop-pilot-runtime.mjs next to the supplied exact main module. Tests make local temporary copies and append internal exports **only for testing**, never in a deployable artifact. Local Node24 SQLite uses actual original migrations/triggers. A competing transaction atomically records unrelated balance deduction and advances live world version immediately before attempted order commit. The test covers a controlled race, not a claim of production trace replication.

4/4 passed. Old five genuine society_conflict aborts: factory120, no delivery, zero order receipts, no supplier revenue. Candidate same five failed atomic batches then sixth attempt: factory72, exactly one order, pending delivery, cost48, supplier+carrier cash48; purchaser personal bank0; retry same command leaves all unchanged, same request ID with different payload rejected. Nine continuous conflicts leave cash120/zero orders; absent walking desk rejects. Concurrent reads measured max in-flight 1→2 under delayed read fixture, stale sample re-read correctly, persisted clock unchanged. Local wall times ~0.27s old failed vs ~1.04s new succeeds; this is not production latency benchmarking.

## Integration handoff

`patchOrderCASSource(originalReadableWorker)` exact unique anchors to produce a readable source change (no auto-write). Compare current trusted source and review the diff; later scripts may change anchors, so fail closed on mismatch.

`patchR486OrderCAS(exactCompiledMain)` matches exact R486 SHA before applying only the processWorld function patch. Do not blindly use on future versions; reconcile legitimate other-team changes and rebuild. Preserve all other modules, assets, bindings and route configuration. Recompute and record output hash; independent review + appropriate release slot. If approved, exercise one authorised owner enterprise order at valid desk, verify head/version + receipt + stock/account/P&L and report delivery timing; if repeated contention persists, stop rather than attempting unsafe SQL direct edits. Rollback = original precise live module/previous deployment, since no data schema changes; committed orders remain valid commerce, never undo real orders by rollback.

