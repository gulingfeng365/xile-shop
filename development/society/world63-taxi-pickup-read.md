# Taxi pickup readiness (proposal; disabled; no Worker route)

This extends the `60ead3c` public-curb-only reader. In the active R137 asset the Finder's
connected options are bus/metro (and only visibly enabled ferry where applicable).
`v-sun` and `v-stream` are road catalog shapes: the production "View vehicle"
event only says to wait on the street or return, and does not request a taxi.
Neither a vehicle texture nor an existing owned/rental car pickup provides a passenger order.

## Narrow future read

If wiring is eventually authorized, a GET-only same-origin handler (suggested
`/api/world/world63/society/taxi-pickup?stop=<registered-id>`) may accept one
verified pickup ID only. No client coordinates, vehicle ID, quote, cookie override, or generation
are input. Use the ordinary authenticated server principal/current role, a server elapsed
clock (not paused world time), active topology, and the official v0 directory.
Apply private/no-store. Duplicate/unknown query fields, unknown role, and access failure
must not query supply. This proposal mounts no endpoint.

Capture read-only committed data for the requested ordinary principal and registered curb;
both same-level pedestrian access from the committed foot and a complete operator view of the
current legally eligible, unassigned fleet are needed. Do not use browser position, render
actor or colors, static timetables, freight dispatch, or map tile proximity as substitute.
Freshness is a proposed maximum 3s, configurable between 1 and 5000ms, measured
by the same server observation clock. A role mismatch on readback or topology/curb expiry
cannot promote a response; source producers must supply one coherent frame.

The response exposes `state`, limited public `pickup:{id,name}` or null,
`reachable:true|false|null`, and `availability`. A complete fresh fleet view with
no eligible cars can report `unavailable-now`; partial/stale/unconnected channels stay
`unknown`. No quote, raw coordinate, balance, vehicle identifier, operator count,
assignment, receipt, fare, or actionable authorization. `available-now` is
observed supply, not promise/dispatch, and does not auto-open a route.

Formal source remains disconnected. First two production prerequisites: a reviewed real
same-level pickup registration for one named city (and authoritative topology validation),
then an actual dispatcher's committed eligible supply and passenger foot-access producer.
A mapped vehicle skin may not be promoted to either. The synthetic adapter is
explicitly tagged and cannot populate this formal source. No production, auth, fare,
write route, or later delivery modeled here.
