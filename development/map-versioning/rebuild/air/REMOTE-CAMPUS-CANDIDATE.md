# Remote civil airport campus — native source candidate

## What the current airport really is

The source owner is `city2d-rebuild-air-airport.js` + `city2d-rebuild-air-airfield.js` with the exact existing sealed survey in `air/airfields.json` (map revision `xl-map-02-05f56dbbb7a3b6f9ac5af2f9`). There are 20 airports, 27 retained airline services and 54 gate/stand positions. The Ginkgo airport has 19 original services/positions, an existing 1000 m runway, 1072×79 m elevated deck, remote shaft, and original 17.083 km underground shuttle link. Its deck is 23 m above the surveyed shaft ground datum.

The old 274×240 game unit `terminalRecords[0].rect` (114.167 m²) describes the legacy **city** terminal scene; it is not the remote airport. The city satellite terminal in the current signed building shard has 1171.306 m² footprint. The remote `expandAirport` only provides the elevated deck, controlled gate/stand locations and protected transfer shaft. It has no new independent terminal building, public arrivals/departures building, legal landside roadside entry, registered parking or operating airport land area. Neither the tiny city scene rectangle nor the deck area is the real airport land area.

## Native geometry candidate

The new independent **source module**, not an isolated game, requires the exact original national pin, frame and 24 units per metre before calling the current `airAirport(id)` owner and uses the actual signed-frame 24 units per metre, unchanged gate service IDs/order, airport ID, original city terminal/door, field shaft, deck, runway and express link. A typed, visible physical rectangular terminal is proposed at the deck rear; floor walls and openings are actual-world-unit geometry aligned to original gate spacing rather than merely rescaling the city icon. Ground-level terrain and support review are separate because the existing native deck is elevated. The candidate has two elevated levels, fixed aligned lift/stair cores, public arrival and departure rooms, an open transverse hall, one controlled waiting room/door per existing service, fixed-size service counters and 32 explicit waiting seats per service. The known native floor area and collision owners validate every authored room door, lobby, vertical alignment and geometric gate approach. These are game design dimensions, not real-world airport engineering standards, staffing, passenger throughput or actual operation.

| Ginkgo candidate | Size / physical area |
|---|---:|
| Unchanged original elevated deck | 84,688 m² |
| Original runway within deck, not additional area | 24,000 m² |
| Candidate terminal footprint | 654×64 m / 41,856 m² |
| Candidate two actual drawn floor slabs gross | 83,712 m² |
| Candidate room net usable | 65,487.208 m² |
| Candidate actor-clear floor geometry | 78,817.760 m² |
| Public plaza | 7,848 m² |
| Candidate local pickup/dropoff street | 9,156 m² |
| Non-overlapping deck + terminal + plaza + local street | 143,548 m² |
| Proposed parking/transit and service side reserve only | 7,904 m² |
| Full candidate bounding planning envelope (includes unallocated strips) | 181,168 m² |
| Existing gate/stand IDs, retained | 19 |
| Explicit design waiting seats, not actual operation | 608 |

The ground local street includes two distinct 3 m lanes, direction tags, median, 2.5 m pickup/dropoff strips and two footways, but lacks a surveyed connection to the current public road owner. A proposed lift shaft and elevated landing connection are not actual permissions to board or enter. The two side reserves are only proposed spaces for future public transport/car parking and service logistics, no parking space IDs, title or asset allocation. The full planning bounding rectangle is **not actual legal airport land area**.

All 20 original remote sites have generated physical design candidates (not installed). They retain 54 source gate positions, produce 1,728 explicitly drawn proposed waiting seats, 168,216 m² aggregate proposed terminal footprint and 336,432 m² gross terminal plates. No new flight or receipt, no new airport ID, no route capacity change, no passenger/vehicle movements, no account/role or financial data.

## Exact original source screen

The accompanying `air-campus-source-screen.json` records the independently SHA-256 verified 20 original field district shards from the currently signed revision manifest. Every proposed main terminal/plaza/local-street rectangle is contained by its original administrative district according to the real `surface()` owner. Native streetRect block envelope intersection on exact shard source is zero for all three core reservations at 18 airports. 青岚机场 overlaps 2/1/2 existing measured blocks (terminal/plaza/street); 霁川机场 overlaps 3/2/3. The candidate itself emits typed blocked-known-measured-block-overlap for these original two conflicts, while the full static review emits blocked for any measured overlap; all others remain pending original protected land and formal authority. These two cannot be placed as drawn, no existing housing, road, title or public space may be replaced by inference. Side reserves are not included in that 20-shard comparison.

The static `air-campus-site-review.mjs` is the next true native-source siting screen: expected original `airPin`, exact district geometry, original `protectedLand` for protected network/water/rail/bus etc, `deckLand` and original support geometry (not structural engineering signoff), same native `onRoad/pedestrianRoadPlace` for positive ground-surface conflicts, known underground and original walking constraints. The source review is delivered but its complete Node invocation has not been executed here; no ground/site proof is claimed from it. A small existing-lift center probe is explicitly not clearance for the larger proposed shaft. A negative sampled road conflict or zero measured blocks is not positive title, clearance, authorization or legal road connectivity.

## Required next integration; no activation here

Continue the same source owner under current signed map, with specific alternative siting for the two actual conflicts and complete original protected source review for all candidate structures including side reserves. Keep the existing public road, transit, pedestrian and property owners, the ground road geometry under elevated decks, original protected shaft, native ground datum, service and gate identities and all confirmed transit/ticket/financial routes. New legal parcel, supports, detailed ground road junctions, public access, arrival/departure scene/state, lifts, public transport and parking rights require actual native owner proof and precise signed-map migration, actual release approval and official-site gameplay acceptance. Existing civil flight and transit players must continue original access and valid ticket/receipt guards until a migration is explicitly accepted. No source branch here is mounted, no D1 or other formal data writes, no signing, no deployment, no official account. 
