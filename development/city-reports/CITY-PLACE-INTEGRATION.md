# CITY Place projection and lifecycle

## Purpose

This adapter publishes only buildings that have finished construction. It joins the existing Society work and development records to the City2D map using a stable building identity and the original parcel address. Planning rows, permits, reserved lots, and construction in progress never count as occupied or built Places.

The current projection is a candidate handoff, not a claim that the upstream Space, Demand, authorization, or receipt services are live. GEO `Space` and MACRO `Demand` continue to feed the planning and rural-capacity work. The Society view exposes completed `places` to clients, and City2D consumes them for the map, exterior venue, and interior floor identity. The nationwide district-to-parcel crosswalk is still incomplete.

## Place identity and state

`development/society/places.mjs` builds an immutable snapshot from `s.works` and `s.development`; `development/society/model.mjs` includes that snapshot in `view()`. Each record carries the contracted `buildingId`, `settlementId`, `floors`, `capacity`, `doorXY`, and `state`, plus source block, plot, revision, use, and known-value flags.

New work identities are `city-work:<plotId>:<work number>`. Reserved-site identities are `city-site:<site id>:<revision>`. Existing buildings without a trusted generated ID use `legacy:<plotId>` during demolition. Their earlier identity remains in `placeHistory` as a removed tombstone if a later rebuild replaces it.

| Lifecycle | Published Place state |
|---|---|
| Application pending / construction pending | No new Place |
| Construction underway | No new Place |
| Completed residential building | `available` |
| Completed non-residential building | `active` |
| Demolition underway | Existing Place marked `demolishing` |
| Demolition complete | Existing Place marked `removed` |
| Rebuilt parcel | New ID and revision; old ID retained as a removed tombstone |

The map index omits removed Places and records with unknown floor counts. A source-block change invalidates the cached City2D tile. The existing plot ID remains the `legacyAddress` and presence alias. New interior keys use the Place building ID, while people and interactions continue sharing the prior `<plotId>:<floor>` address for old clients.

Known floor counts now provide an elevator tower and matching room floors for completed multi-storey works and site buildings. The map uses the generated street stop for `doorXY`; reserved-site development uses the same plot-index offset as its rendered street entrance.

## Capacity and demand boundary

When no trusted capacity source exists, Place reports integer `capacity: 0` with `capacityKnown: false`; occupancy is also marked unknown. Consumers must not treat that sentinel as an actual zero-capacity building or add it to built-capacity totals. Current local construction records provide floor count and use, but not dwelling count, classroom seats, hospital beds, or actual occupancy. National existing-building inventory and district crosswalk are unavailable, so the snapshot is deliberately partial.

GEO geometry and MACRO population / household demand remain separate inputs. Candidate rural capacity and planned unit needs are not converted into Place records. A later adapter can populate capacity when the owning source supplies an authoritative count and unit.

## Authority, compatibility, and rollback

The Place carries `authorityState: legacy-society-unverified`. SHARK owns construction authorization and settlement. PR21 does not currently provide the construction authorization or writeable receipt/refund interface required to move the legacy works payment path onto SHARK, so this adapter does not manufacture either one. Existing local works payments remain a known authority gap.

Existing City2D room presence remains keyed by the legacy plot address. The versioned interior identity is additional metadata; no persisted room keys or player saves were migrated. Reverting the Place integration code commit removes the projection and renderer adapter. It writes no formal geography, persistent save, or production data.

## Verification

- Place factory and index checks reject malformed sources, unknown-floor render entries, and removed entries.
- Society projection checks cover pending/completed construction, open development sites, demolition, and rebuild tombstones.
- Room-link checks verify a new building ID retains the old presence alias on every floor.
- The national required test command passes 13 tests; Place, rural, room-link, and lifecycle checks pass 22 tests.
- Desktop and touch-emulated `/life` runs enter the original Silver Ginkgo School through City2D and reach its floor-1 interior. The after screenshots are in `evidence/`.

## Remaining gaps

- No complete existing-building inventory or district-to-Place crosswalk.
- Building capacities and occupancy are unknown; national actual-versus-demand capacity cannot be computed from these Place records.
- School staffing / attendee limits and hospital beds remain absent from the source records.
- MACRO has not supplied `ruralHouseholds`; rural capacity outputs remain candidates.
- SHARK construction authorization, settlement, refund, and receipt write interfaces are missing.
- Occupied-home migration across demolition and the complete public-road connectivity graph need LIFE / GEO integration.
- New identities preserve the legacy room presence alias, but cross-client online migration to versioned room keys is not implemented.
