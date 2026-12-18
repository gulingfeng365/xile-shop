# Xinglin T1 single-car passenger proof, isolated HTTP only

This development checkpoint is not mounted on the official Worker.
It uses the existing R134 Xinglin T1 stations, actual north platform and
arrival point from 7d46910, direction +1, existing railClock open-door
threshold and existing 4-second leg duration. The per-run single car ID is
**new and mock**: the official exterior animation does not establish a
durable exact car ID or actual causal operator schedule. The two-stop
experiment does not claim this cadence is a published live timetable.
There is no bank, cash, fare, ticket purchase, authorization change,
inventory or production migration.

The isolated read authority binds its private receipt to authenticated
UID/CID/generation/world scope plus two physically verified station IDs
and the one current experimental car. The gate consumes only recent
server-supplied presence at the origin's real north platform. The
client cannot supply coordinates or choose another door. A SQLite
row signed with a test-only secret can be retrieved after page/handler
refresh only by the same role and before the existing calculated stop.
The HTTP payload returns projected progress, not an authoritative
new coordinate or any authority to move a real passenger.

`node --test tools/tram-passenger-isolated-http.test.mjs`
Node loopback HTTP: wrong car/door, stale presence, client coordinates,
identity changes, two requests racing for one board, signed row tamper,
and the deadline are negative; reloading the same active service and
same role reads the original signed row at 40% progress. Neither the
synthetic response nor its fixed Node test secret is a public contract.
No real website account/session, D1 topology, DOM/actual browser,
navigation handoff or production gameplay was used.
