# Isolated G101 official POST and storage boundary

Run `node --test tools/rail-native-role-worker-sqlite.test.mjs` (Node 24).
There are five tests. The last sends real loopback HTTP requests to the
actual R132 official POST entry:
`world63OwnerEntry → authorizeWorld63/readAuthority → worker.fetch →
processWorld → railAction → readState/writeState`. It uses the original
rail geometry, gate, clock packet validation, formal scope derivation and
SQL migrations. Inserts the proposed binding into the unique existing
`act` call in memory. No checkout Worker, Cloudflare resource or live
service is modified. Exact baseline:
`1b54df3a0ebcc25b6db93db4358449836e037fb1`.

The Node SQLite adapter implements D1's prepare/bind/read/batch shape.
The database and synthetic sessions are memory-only. No service listens
outside the loopback random port; the listener is closed at exit.
The authority input clock is a stub binding, and the unrelated NPC
simulation/advance, world calendar and view projection are fixture
boundaries. This is not Cloudflare workerd or D1 runtime validation,
official browser testing, or an actual ride in the game.

Observed 5/5: zero-delta receipt and new binding persisted together;
repeated request did not write; incorrect station gate and an in-progress
legacy record did not write; missing native CID kept boarding behavior
without fabricating a binding; injected batch failure rolled back role,
receipt, and version. On the actual official POST dispatch, missing and
expired sessions returned 401; a wrong origin or map mode returned 403;
valid synthetic session plus original station gate returned 200 and
stored the server's native CID/world scope, not client-provided values.
The separate `purchase` action returned 409 without writing; real ticket
purchase is not implemented by this change. User and bank balances
were unchanged, and no real account, balance, credential, or stored
production data was used.
