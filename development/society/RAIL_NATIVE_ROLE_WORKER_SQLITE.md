# Isolated G101 board storage boundary

`node --test tools/rail-native-role-worker-sqlite.test.mjs` (Node 24).
Runs actual R132 `processWorld`, `railAction`, rail geometry catalogue,
formal scope derivation, `readState`, `writeState` and unchanged SQL
migrations against SQLite in memory. Inserts the proposed wiring into
the unique existing `act` call anchor in memory; no repository Worker
or live service is modified. Exact source baseline:
`1b54df3a0ebcc25b6db93db4358449836e037fb1`. For a changed source, the
fixture must be reviewed against the active Worker again.

The local adapter implements D1's prepare/bind/read/batch shape. The
clock, unrelated NPC simulation/advance and view projection are
fixture boundaries; `processWorld` receives an already authenticated
synthetic user. This does not exercise Cloudflare workerd, D1 bindings,
HTTP auth, browser, or actual boarding on the site.

Observed 4/4: zero-delta receipt and native journey metadata persisted
in one transaction; duplicate request reuses state without writing;
incorrect station gate and in-progress legacy record rejected without
writes; a missing native CID still permits the existing zero-fee ride but
does not fabricate a binding; injected transaction failure atomically
rolls back the role change, receipt, and version. User and bank balances
remain unchanged. No production assets, accounts, or data accessed.
