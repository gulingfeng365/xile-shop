# CITY Place, capacity, and construction handoff

Baseline: `dc73b569` on `handoff/six-teams-v1`, descended from the requested game baseline `29443bf41dfeb875bdc73ddce055bd716cdcbde9`.

## Physical stock versus demand

The 63-city and 296-district tables are candidate demand and planned capacity. National City2D still creates blocks lazily and has no complete building stock ledger or district-to-building crosswalk. The city-lab engine now reports only generated, completed sample buildings. Those sample counts stay outside the national inventory. A missing live building count is recorded as unknown, never zero.

The current Place contract is `buildingId`, `settlementId`, `floors`, `capacity`, `doorXY`, and `state`. The current renderers do not have one source that supplies all six fields for a completed building. In particular, the city work records have a plot door and a phase but no stable building identity, capacity, or occupants. The site-development records have a plot ID and floors after completion, but no occupancy or Place revision. City territory IDs are available; the mapping from an urban plot to a GEO settlement ID is not.

## Current construction paths

`site/city2d-development.js` has dedicated reserved/vacant and derelict parcels. It can clear a derelict structure, build a new structure, and render an open building. `development/society/works.mjs` handles ordinary parcel and paired-road jobs. `site/city2d-works.js` overlays construction and restores the old plot address after a replacement. These are separate paths; neither writes an append-only Place history or resident move record.

The current request path debits the player and credits contractor stock/cash in the Society model. The optional local government role can dispatch immediately, and a local window worker auto-dispatches after five game minutes. The SHARK PR21 candidate adds a read-only authority snapshot and bank reconciliation, but no construction authorization, escrow, settlement, or compensating Receipt API. Its evidence explicitly says the reader cannot replace write authorization or settlement. CITY cannot safely claim these local transfers are SHARK-authorized or settled.

## Required cross-team contract

Before CITY can make the requested lifecycle authoritative, SHARK needs to supply a server-only, idempotent write seam for a CITY `requestId` and exact `amountMinor`/currency, with scoped authority, expiry, and a successful Receipt. The Society worker must derive all costs and actors server-side, reject client-supplied approvals, and commit work state only with the matching SHARK response. A missing dependency must leave bank balances, contractor stock, addresses, and occupancy unchanged.

The proposed lifecycle is:

1. Reserve a known parcel at a source revision; reservation alone produces no Place capacity.
2. Ask SHARK to authorize the demolition/build/road operation and settle its exact charge. Keep the work `requested` until a valid server response exists.
3. Before demolition, check the current Place revision and occupancy. If occupied, require LIFE's person/household move plan and destination before clearing the old Place.
4. On completion, publish a new Place ID and revision from the built entity, with measured floors, people capacity, settlement mapping, and exact door coordinates. Planned values stay in Demand.
5. Update the old address as a readable alias/tombstone, move authorized occupants once, and retain the versioned room key while old clients use `plotId:floor`.
6. For road work, atomically close both endpoints only after a connected pedestrian/emergency detour exists. Publish a route revision and resume interrupted Journeys after reopening.

## Compatibility and rollback

Keep legacy `s.works`, development entries, plot IDs, and `plotId:floor` presence keys readable. Do not backfill fake Receipt, Place, or occupancy records for old saves. A failed transition must leave the previous Place revision and its address in place; a post-settlement reversal needs a separate SHARK compensating Receipt. If a new adapter is reverted, its additive records must remain readable as history by the legacy renderer.

## Remaining dependency and evidence

- SHARK: server-side construction authorization, settlement, cancellation, and compensating Receipt.
- LIFE: person/household occupancy record and migration event for demolition.
- GEO/MACRO: plot-to-settlement crosswalk and per-place capacity unit/producer.
- CITY: append-only Place revisions, stable building identity, completed-only capacity, and a door/address migration consumer.
- CITY/GEO/LIFE: route connectivity and Journey resumption during paired road closure.

The scoped works tests cover funded local behavior, city-role dispatch, paired road closure/restoration, and visible demolition/rebuild address compatibility. They do not prove a SHARK receipt, refund, occupant migration, or connected detour. The exact requested suite and the isolated `/life` campus entrance are recorded in the accompanying test evidence; no canonical geography, official saves, or production environment was changed.
