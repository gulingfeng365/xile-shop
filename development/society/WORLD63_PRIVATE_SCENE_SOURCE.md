# Private regional scene source candidate

This module adds an optional Worker entry, not an endpoint in the ordinary
website. Build independently. Provision only as a service binding; public
routes, workers.dev, browser credentials and direct web access are not part
of the deployment contract. No binding change or migration is authorized
by the existence of this candidate.

## Formal diagnostic path
`POST https://scene.internal/v1/apricot-north/snapshot` accepts the exact six
fields used by #341. A server clock sample, exact formal normalized world
version/epoch and formal municipal road signature must agree before and
after reading. The response is **409** and every coverage bit is false
even if #343 civic events, #348 parking and #349 verified commuters all
return positive bodies. It is never a replacement complete provider for
the public game. Existing #347 consumer therefore remains closed.

## Independent, explicitly isolated domain
The separate `/v1/isolated-apricot-north/snapshot` path uses a separate
D1 registry. The public path cannot see isolated frames. The manifest
is immutable and versioned frame replacement uses a single committed
SQL compare-and-swap. Each enrolled external scene object must have a
real state from the sole private simulation owner, including explicit
offstage state; unknown objects and missing states cannot be counted as
empty. Seat reads additionally require enrolled vehicle and seat
records. Coverage applies to this private domain ONLY, excluding
the regional owner's own scheduled/ambient entities, and must not be
combined with public world occupancy.

The service does **not** create or enroll actors. Its commit function is
in-process server code, never HTTP; a reviewed dedicated closed-world
owner must be the exclusively authorized writer and must guarantee all
external dynamic entities enter through this inventory. Use separate
isolated IDs, scene entry, storage and permissions, not a formal player
location or real account/asset write. The read-only formal reference
clock and ground are shared; the isolated object state does not publish
to formal D1. No production database should receive the accompanying
schema. An alias containing known society/session tables is rejected.

A reviewer must still provide and verify the dedicated owner's actual
admission/inventory lifecycle, real motion frames, complete membership
(every private vehicle/seat/person and obstruction), isolation on all
caller paths, and binding-only service deployment. Merely bootstrapping
the test schema and filling rows does not give production coverage.
Transport/lake caller integration to this separate private path and
explicit domain is not yet authorized or implemented. Current formal
public vehicles/parking/people/closures/seats still lack universal
authority coverage. Do not mark #29 or #350 as delivered.

Test with CITY_NATIONAL=1 node --test development/society/world63-private-scene-source.test.mjs.
Only the isolated test clocks/owner and independent temporary SQLite
databases are mutated. Rollback: leave the ordinary entry unchanged,
remove the unbound candidate module; no formal data migration or
coordinate change.
