# Workers Paid resource budget (candidate)

This isolated tool does not modify Cloudflare, invoke remote APIs, run jobs, or touch the game database. Account subscription and billable usage require Billing Read permission; do not substitute zeroes for unavailable metrics.

## Inputs and usage
Supply an authoritative account-level usage snapshot for the current billing period, including other workloads in the account. D1 storage is a current byte gauge, not a GB-month bill. The other counters must use billing-compatible cumulative units. The proposed file contains conservative increments for the next batch, including index writes, retries and actual measured CPU. Storage increments are estimated net retained bytes. Example (synthetic only):

```json
{"worker_requests":1000,"worker_cpu_ms":100000,"d1_rows_read":50000,"d1_rows_written":1000,"d1_storage_bytes":495616,"do_requests":0,"do_gb_seconds":0}
```

```sh
node ops/cloudflare-budget.mjs --self-test
node ops/cloudflare-budget.mjs usage.json proposed.json
```

Exit 0 means within the advisory 80% internal resource budgets; 2 means unknown or beyond a budget; 1 means invalid input. Warning at 70% of included quota. This is not an atomic reservation mechanism, billing forecast, real-time monitor or provider spending cap. Do not use it as an independent production authorization gate. A live integration must authenticate the snapshot source, verify period/freshness, account for concurrent reservations and batch retries, and use a separate atomic job ledger. On incomplete/stale telemetry, pause discretionary NPC expansion/analytics rather than existing player wallet, election, or recovery traffic.

## Integration plan
Keep the actual deployed Worker topology and production bindings unchanged. Continue incremental changes on independent task branches. This seven-metric advisory tool is not a comprehensive Cloudflare bill or an automatic admission check: plan-specific limits, D1 database counts, other products, live snapshot freshness, and concurrent reservations must be checked separately through the existing release and approval workflow. Do not schedule or deploy a worker on the basis of this tool. Use durable checkpoints, bounded jobs, and idempotent event keys. NPC population: stable deterministic base attributes plus sparse deltas, event-driven or batched macro updates, no per-NPC per-frame or per-game-day writes. Keep critical economic ownership and unique votes authoritative; do not approximate those as aggregate balances.

For multiplayer, test district-scoped Durable Objects with WebSocket hibernation before adding always-on rooms. Reserve D1 for durable economic and social changes; avoid persisting every movement sample. Realtime media has separate costs. No new subscription or usage overage is approved by this document.

## Monitor
Cloudflare Billing > Usage and Workers/D1 Analytics provide actual source metrics. User can create the 8 million requests alert in the account UI and check existing budget alerts. Billing Read is required to retrieve actual billing metrics; do not request Billing Write merely to read. Workers and Durable Objects spend controls have separate product scope and can interrupt service. D1 storage/writes and other charges are not covered by a Workers limit; use measured batch budgets and alerts.

Official sources:
- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/d1/platform/limits/
- https://developers.cloudflare.com/durable-objects/platform/pricing/
- https://developers.cloudflare.com/workers/platform/spend-management/

## Status and rollback
Standalone helper, nine native synthetic checks pass including rejecting inherited property names as unknown metrics. The included seven standard limits were checked against current official pricing documentation; the account subscription or live account usage has not been verified and no account-specific conclusion follows. No production deployment, no schema changes, no new paid resources, no changes to account or live data. Remove this candidate branch/file if not adopted. Before integration, re-check published plan and account-specific usage limits; do not silently treat unknown values as zero.
