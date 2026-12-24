# Registered depot physical evidence (private candidate, #29)

This increment restores the real-map R74/R78 candidate (2439dd8) with the
server-issued vehicle instance from #345. The existing parking transaction
is the sole persisted pose source. The scope includes the exact UID, CID,
generation, world epoch, active title, private vehicle instance and model.
The bay and instance are exclusive in their epoch. The transaction verifies
physical motion, uninterrupted trusted occupancy spans, the server clock
revision, complete departure from the actual bay, and a stationary return
with a legal door exit. It persists the terminal event, motion, world version
and clock revision together with its CAS update. It ignores request body
coordinates and client-provided instance IDs.

`readParkedObstacles(db,world,key)` reads the occupied R74 rows, current world
head, matching holder and event in one SQL snapshot. The authoritative park
event, instance, epoch, motion and revision must match. It verifies the
actual current map, rejects conflicting/stale evidence, emits only the
vehicle footprint and a reserved bay namespace, and never transmits
account, role, title or instance IDs. No accepted record means no invented
vehicle; a broken/contradictory record makes the source unavailable.

For the #343 / #347 private regional pilot, compose:
`withParkedEvidence(db,world,withCivicObstacles(db,existingTrustedSnapshot))`
as the existing surface snapshot provider. The wrapper does not claim
coverage for parked cars or any other partition. A missing five-way complete
external snapshot is still a hard failure. The candidate is not mounted in
the website or Worker; it has no public route and performs no production
migration or writes. SQLite schema here is strictly an isolated fixture
definition adapted from R74; never run it on player data.

Verified in Node 24 real SQLite, same official national map geometry, four
parking tests and two #345 registration tests. One test actually purchases
a car through processWorld, obtains the same privately issued instance
through the authoritative key adapter, then drives out and back in the
existing R78 real-map server simulation. An independent reopened SQLite
connection projects the actual committed footprint. Tests reject forged
client coordinates/instance, swapped title identity, revision/epoch/head
mismatch, omitted coverage, reserved-ID conflict and departure replay.
No genuine browser or production test has been done.

Remaining blockers before a region can use this for official acceptance:
production-grade developer-approved dealership delivery with authoritative occupancy,
not a title, a client coordinate or a selected lot alone; the singleton
trusted scene owner, full continuous occupancy/actor control, movement and
door-exit handoff, and parked-to-road/out-of-scene recovery across process
restart; unexpired vehicle authority, persistent D1 transaction/CAS under
approved schema, and actual coverage of all relevant regional bodies. The
isolated test deliberately seeds an existing initial park position and supplies
controlled occupancy. It must not be used as proof of any production park
or full city coverage. Rollback for this candidate is removal of these private
modules; no production data is touched.

## Initial registered depot delivery (isolated increment)

The original fixture anchor is no longer needed for a new private car in
the dedicated pilot. Only an explicitly installed isolated server owner,
a new server-issued instance, a valid existing role, the same world
head/epoch and a running dual-phase clock are admitted. The legitimate
dealer order already uses the city sector-8 employer; the current real
map's verified freight/dealer handover apron is resolved from that same
district by the existing freightPickupCounter and chooseRegisteredDepotBay.
This is an off-road actual authored parcel, **not** a buyer position, a
browser spawn or an invented 4S shop. This pilot admits only one verified
handover bay per city, not all city parking. A trusted owner must certify
the current exact occupancy, and the existing database exclusivity prevents
a second concurrent delivery. If the bay is unavailable, the transaction
does not sell the car or charge the buyer.

`WORLD63_INITIAL_DEPOT=isolated-v1` applies solely under sandbox with
`WORLD63_VEHICLE_INSTANCE=new-issues-v1` and the private server symbol owner.
The normal production path remains unchanged and no binding is created.
The existing purchase batch writes the receipt/debit, new title, exclusive
parking anchor and its issue event together. A read verifies the exact
committed purchase receipt, persisted invoice, epoch, instance, role and
physical parcel before contributing a footprint. If evidence becomes
unknown, the source refuses rather than deleting/relocating a parked car.
Older titles without role IDs, or without a new issue, are not backfilled
or shifted. No public location is emitted, no production data changes.

Five additional real SQLite tests: purchase with forged client coordinates
and instance; same real-map R78 driving start from the resulting initial
anchor and proven departure allowing a second purchase; two independent
connections, winner only; blocked/uncertain occupancy and forced failure
after receipt and title statements, whole batch rollback; legacy/missing
CID preservation; invalidated receipt rejects read. Both the occupancy
provider and role identity are controlled isolated inputs; no coordinates
are manually planted as the initial parked pose. The isolated test schema
only adds the issue event case. Real D1 persistence and external coverage,
production dealer vehicle-stock continuity, authorized sale/rental handoff,
vehicle identity recovery on real role changes and a trusted physical
actor/terminal owner are still necessary before enabling a production
version. That is explicitly out of scope for this candidate.
