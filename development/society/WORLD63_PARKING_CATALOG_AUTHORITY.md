# Formal parking geometry and authority map

Baseline: formal release 12f46b8. This is a source and isolated test index, not live inventory, occupancy, a reservation policy, or browser acceptance. Coordinates are map units, not metres.

| Candidate geometry | Verified | Not verified |
|---|---|---|
| 63 freight depots, sector 8 (`city2d-depot-aprons.js`, `freightApron`) | Existing authored plate, clear standard vehicle footprint, continuous physical paved exit in 63 cities; designated pickup counter and local side-door walk check. In 喜乐城 counter (7895350,8350028); apron center (7895433,8349728); east vehicle access (7895513,8349728). In city 2 center (7013393,7839248); east access (7013485,7839248). | No long-term private rights, durable occupation, or every vehicle size. Sedan fits each example; coach does not. Counter entrance is not the vehicle driveway. |
| Generated marked street bays (`parkingBays`) | Existing map markings; coordinates, length and direction known. 229 of 1,890 exact generated apartment entrances have 252 marked spaces on the same tile. | No assigned residential rights based on rent; no occupancy or every door-to-space foot route. 杏花苑 road-967293077 exists but has no marked bay on its block. |
| Sunny Mall road-965959729 | Mall block has no marked bay. Adjacent public marks (7842885,8346594), (7842901,8347326), (7843022.5,8347326). | Not mall inventory or free spaces. Two existing zebra endpoints need curb joins on the baseline: candidate 6f0271e validates all three strict approaches, but the raw markings alone cannot certify a path. |
| Bicycle and motorcycle models | Fixture-only cycle rack and side clearance code. | No ordinary formal SKU/title, custody, parking rights, or present in-world instance to claim. Do not report fixture poses as vehicle assets. |

## What the server can prove now

- A logged-in account is resolved from its official session. The own society projection can return a current role and private `me.caravan`; the latter carries plate, city, model, acquisition and rental/insurance fields. Committed register/rent/return/resale receipts describe those transactions, not a static coordinate or a durable physical vehicle identifier.
- `world63VisualReturnScope` partitions presentation by validated UID, formal initialization epoch and generation. It is not vehicle permission. Validate exact current CID separately where available; a missing CID is not proof of a new role.
- `society_presence` is a temporary, anonymous display sample, not an odometer, verified terminal pose, vehicle parking event, or reservation. Current page maps such as `parkedLocations` do not persist across browsers.
- Return, rent expiry, and a pre-owned listing being removed do not prove that a vehicle has cleared a physical bay. Do not clear an occupation from any of those alone.

## Minimum safe connection

Start with the bounded verified freight apron subset rather than inferring nearby residential rights. Add explicit server-owned bay and instance registries only when authorized, and confirm versioned map geometry plus an actual clear vehicle hull and safe curb access for the model in use. Bind the claim to authenticated UID, exact current CID, world initialization epoch, active title and a server-attested motion event. Validate and write a monotonic vehicle sequence under the same transaction as bay/vehicle uniqueness and the private receipt. For reads, recover coordinates from the verified bay catalogue rather than client JSON; in public show only bay ID and occupied state, or unknown if the snapshot is not authoritative. A painted mark, browser frame, licence plate string or refund is not an entitlement.
