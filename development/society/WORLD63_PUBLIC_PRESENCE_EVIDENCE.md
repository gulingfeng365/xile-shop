# Public walking observations on the regional branch

On the R453-derived regional branch at d67198092, `world63-owner-entry.mjs` authenticates
the ordinary player and passes same-origin POST presence to `worker.mjs`.
`presence.mjs` validates room and integer range, then writes supplied x/y
and the server wall-time seen. Its own comment classifies position as
ephemeral visual hints. `society_presence` contains no CID, generation,
world epoch, world version, clock revision or accepted server step receipt.
An in-range teleport claim passes this API, even though no server movement
occurred. The displayed avatar's generation or the server's onlineSince
is not a movement or life-binding proof. Neither a current login nor a
current character row can retrospectively prove who occupied that foot.

The candidate diagnostic read is server-local only, default disabled
(WORLD63_PUBLIC_PRESENCE_OBSERVATIONS=read-only-diagnostic-v1).
It reads the exact normalized public head, immutable epoch and actual
dual-phase world clock, bounded region, wall freshness <5s, eligible
current first-life role and active session, before/after matching
projection. Closed/indoor/vehicle/expired/future/stale records and all
generation>1 samples are omitted; the schema cannot distinguish valid
new-life samples from stale old ones. Client coordinates are kept only as
anonymous visual observations, no UID/CID/alias/profile/credential.
Each explicitly lacks physical authority. There is no `bodies` array:
`pedestrians:null`, coverage false and complete false even when rows exist.
These observations must never stop traffic or authorize a seat/physical
movement, injury, drowning, asset or enforcement transaction.

For public physical pedestrians a new authoritative movement source still
has to own real foot registration, accepted geometry/time, CID/epoch and
mint version-fenced commit receipts. Private #333/359 cursors do not
cover ordinary public players; do not repurpose them. The new read is
limited to browser telemetry. It provides no regional coverage guarantee. No production read/write,
public routing, database migration or deployment in this patch.

## Limits and review

The reader requires the national grid. It captures the requested key and rectangle before the first await.
It compares two projections over a fixed observation window, applying the
current session cutoff to each. Clock and epoch checks surround the reads.
The final world head is checked after the last clock sample. Differences
between projections, backwards clocks and out-of-window samples invalidate
the result. These checks cannot prove account
continuity when the anonymous rows are identical. Revocation after the
last eligibility check can still race the return.

The checks here apply only to this regional branch. The newer #1651 map
has separate position and vehicle logic. No caller, route or binding is
added. The historical test file contains isolated database fixtures and
has only been checked statically in this integration. Runtime acceptance
requires authorization and the official site.
