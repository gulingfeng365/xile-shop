# World63 bus reload: ticket and vehicle are different sources

R101 code still includes the legacy account-level endpoint `/api/world/transit`
(`site/_worker.js`): it uses the four old stops and legacy line codes under
`XILE_WORLD_DB`. It stores reserved seats. Its display state “moving” or
“arrived” is calculated solely from the ticket's dates. It does not record a
World63 role generation, a boarding event at a vehicle door, the physical
phase protocol, or a vehicle ID. The old ticket lookup and old map ticket UI
are not part of the official 63-city game bundle.

A legacy ticket can be read across reloads without reserving a second seat.
That is not a passenger-position restoration in World63. In particular, both
old and new may call an origin 银杏路, but the real Silver route's entity,
cycle, surveyed geometry revision and directions are distinct. The official
map's existing `silverRide` has a per-page scope and confirms the phase on a
browser visibility wake; it cannot prove occupancy after a page reload.
The isolated Apricot candidates retain their own, narrower conditions; this
audit does not open them or treat a scheduled timestamp as actual boarding.

An official continuation must join the **same** accepted booking/zero-fare
ride and authenticated world/role generation to a recorded real boarding
event and a specific physical vehicle/run/direction. That same authoritative
movement must own both route progress and a genuine same-run arrival. On
load, read that join only. No purchase, debit, repeat boarding, guessed pose,
or arrival from an elapsed timetable should be triggered by a ticket read.
If vehicle/boarding proof is absent, the old order remains visible only in
its existing ledger; no live-view or movement is created.

The targeted regression runs the unmodified legacy Worker code and original
seat table in SQLite, then contrasts that active ticket with the actual
compiled Silver 1 road vehicle. No production routes, databases, clocks,
orders, fees or transport interfaces are changed.

```sh
CITY_NATIONAL=1 node --test --test-name-pattern='read the same legacy moving ticket' development/v44/transit/map-handoff.test.mjs
```
