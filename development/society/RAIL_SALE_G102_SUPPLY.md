# G102 test-only sellable supply

This adds no published schedule, price, ticket, customer, or checkout button.
The local `cd41af9` checkout's supply callback can join three explicitly
registered records by run ID + line + direction + revision: departure, physical
coach inventory, fare policy. The existing game G102 catalogue supplies route
and duration. The existing cabin's row labels validate explicit stock without
creating stock from its picture. Only a sampled running dual-phase clock with
the matching motion revision qualifies; calendar time is not the deadline.
Missing, malformed, sold-empty, or expired inputs return no sellable row.

```sh
CITY_NATIONAL=1 node --test tools/rail-sale-supply-isolated.test.mjs
```

Tests use National runtime source, both directions, synthetic run/coach/fare,
and the existing quote HTTP Request handler with in-memory SQLite. No purchase
is called. No Worker or formal route was changed or deployed. Before a formal
sale, a separately authorized source must provide actual published departures,
per-run coach stock, and a reviewed charging/refund policy; neither the NPC
departure slot nor the existing free station check-in provides them.
