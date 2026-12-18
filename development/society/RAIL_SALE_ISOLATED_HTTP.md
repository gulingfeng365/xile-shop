# Local-only simulated G102 checkout via HTTP

This package is **not mounted on the official site**. It cannot provide
real tickets. It mounts only in a loopback test server, explicitly refuses
non-loopback URLs and persistent SQLite files, and uses isolated tables
created solely by the test. Nothing is added to the production Worker,
bank ledger, account, journey, gate, or migrations.

The G102 route uses the real national map catalogue (喜乐西站 → 松泽湖站)
and its actual configured duration. Server fixture data supplies a mock
departure instance, inventory, ticket rules and a mock fare; none of the
numbers/seat identifiers is an official published schedule, price or seat.
With those inputs absent, the HTTP endpoint replies `not-on-sale`.
Official 01 zero-charge in-person boarding is unchanged; K102 zero-charge
trial cannot be bought via this checkout and is not evidence of payment.

```sh
node --test tools/rail-sale-isolated-http.test.mjs
```

This uses a genuine HTTP loopback socket and Node's in-memory SQLite,
parses the same input the local checkout caller sends, and exercises
quote, real seat allocation, local balance update and saved receipt inside
one transaction. An identical retry returns that receipt, even after the
local handler restarts or the sale closes. A different key for the same
actor and departure must not debit twice. The route direction, fare-rule
revision, seat availability, and server-bound role are not client inputs.
The checkout and isolated fixtures are not the official authenticated UI,
D1 multi-instance behavior, a published seat map, a migration, or actual
selling/boarding. Existing preview `9008510` remains read-only.

Before linking any official purchase control, obtain authoritative sale
instances, fare/revision, actual seat inventory and payment/refund rules;
bind the authenticated role and use a reviewed production transaction
with a legitimate funding source. Verify quote → seat/receipt in the
real station UI and never silently consume the free boarding action.
