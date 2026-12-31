# CITY-04: Rural service access candidates

## Scope and method

`development/world/rural-services.mjs` accepts MACRO `Demand.rural` rows and allocates residents to GEO village, hamlet, and dispersed-settlement weights with deterministic largest remainder. It then computes shortest geometry distance over candidate `乡村道路` links to the nearest settlement with a candidate school, clinic, or bus-stop count.

This adapter reports candidate access only. It does not infer a service-radius threshold or travel time, does not validate facility seats/beds/visits, and does not create Place instances. Candidate facility counts are not confirmed buildings. Road edges are treated as undirected because the source does not provide direction; the search can select a candidate facility across a district boundary. These assumptions are explicit in the result metadata.

## GEO reference run

No formal MACRO snapshot was available for this run. The fixture copied each district's candidate rural population from `design/world/regions.json`; it validates conservation and network behavior but is not actual Demand or actual rural service coverage.

| Service candidate | Provider settlements | Candidate facility count | Rural settlements with a road path | Without a path | GEO reference residents without a path | Median / p90 / max road distance (km) |
|---|---:|---:|---:|---:|---:|---:|
| School | 1,229 | 4,394 | 16,107 / 16,575 | 468 | 119,745 | 7.140 / 18.895 / 77.546 |
| Clinic | 5,680 | 9,069 | 16,574 / 16,575 | 1 | 165 | 5.237 / 17.952 / 77.546 |
| Bus stop | 13,236 | 29,971 | 16,574 / 16,575 | 1 | 165 | 0.000 / 10.935 / 77.546 |

The reference totals cover 296 districts, 16,575 rural settlements, 5,710,871 GEO-reference rural residents, and 17,108 candidate rural-road edges. For example, `YD-QL-04/village/0001` has no local school or clinic candidate and is 11.927075 km by the candidate road graph from `YD-QL-04/town/0002`. The farthest school/clinic route in the candidate graph is 77.546072 km from `YD-BC-04/village/0005` to `YD-BC-04/main/0001`.

These figures show gaps in the candidate road-to-facility graph. They do not establish real-world access failure: facility coordinates, capacity, service eligibility, actual MACRO demand, and an accepted distance standard are still missing. The 468 school-path gaps and long routes should be reviewed with GEO and LIFE before any candidate is treated as a public-service commitment.

## Verification and follow-up

Run `node --test development/world/rural-services.test.mjs` from the repository root. The suite checks Demand conservation, stable provider selection, the national candidate graph gaps, and rejection of malformed or duplicate district inputs. It also asserts that results remain `candidate`, capacity remains unknown, and no Place instances are created.

Next, rerun against a versioned MACRO Demand snapshot; ask GEO to verify disconnected and long-distance candidate links; ask LIFE to define the service-radius, access, and facility-capacity contract. CITY should only publish a service location as Place when a completed physical facility supplies its stable identity, entrance, and known capacity.
