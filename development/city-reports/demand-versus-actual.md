# CITY-01: demand versus actual generation

**Status:** candidate design audit, not a production census.

This report reads all 63 files in `design/world/cities/`, their 296 district rows and settlement arrays, the population ledgers, the current `development/world/planning.mjs` adapter, and its downstream `labSample()` generator. The machine-readable tables are [city-demand-vs-actual.csv](city-demand-vs-actual.csv), [district-demand-vs-actual.csv](district-demand-vs-actual.csv), and [city-lab-samples.csv](city-lab-samples.csv).

## National totals checked

| Measure | Result |
|---|---:|
| Total city rows | 63 |
| Total district rows | 296 |
| Candidate design area km² | 350000 |
| Land-use budget Σ km² | 350000 |
| Administrative populations checked | states=12; cities=63; districts=296 |
| National planned population | 25000000 |
| Average design density, residents/km² | 71.428571 |
| Main-city area Σ(population ÷ density), km² | 2946.39553 |
| Planned required dwellings, reconstructed from each settlement | 10765872 |
| Planned housing units | 10879469 |
| Planned unit surplus | 113597 |
| Planned capacity, people | 25293445 |
| Planned capacity surplus, people | 293445 |
| Planned residential buildings | 3260072 |
| Planned facility building demand, excluding parks/bus stops/metro | 3374342 |
| Planned building demand, same scope | 6634414 |
| World clock rate | 50x |
| Map units per km | 24000 |
| National actual building and capacity totals | unknown: no national actual stock ledger |

The area check is the sum of each city’s main settlement population divided by that same settlement’s density. Stored footprint area is not used to compute any main-city area in this report. At six-decimal presentation precision, the total is 2946.395530 km² (design reference: 2,946.40 km²). The candidate scale metadata confirms a 350,000 km² land-use budget, 12 states, 63 cities, 296 districts, 25,000,000 residents, an average 71.428571 residents/km², a 50x clock and 24,000 map units/km; 729×24,000 = 17,496,000 and 687×24,000 = 16,488,000.

## Demand-side deltas

The CSVs keep planned demand distinct from planned supply. `planned_required_dwellings` is reconstructed as Σ ceil(population ÷ household ÷ occupancy) over settlement rows because the published `settlementColumns` omits its intermediate `requiredUnits` field. `planned_unit_surplus` is planned housing units minus that required-dwelling demand. `planned_capacity_surplus_people` is planned resident capacity minus planned population. These are design buffers, not built inventory.

At city level, the reconstructed requirement is 10,765,872 dwellings, the candidate plan supplies 10,879,469 housing units, and the plan carries 113,597 additional units. Planned capacity is 25,293,445 people, 293,445 above the 25,000,000 design population. Candidate residential building demand is 3,260,072 buildings; facility building demand is 3,374,342 more under the ledger definition, which excludes parks, bus stops and metro from its building count.

## Actual generated entities and the national gap

All national actual building, housing-unit and resident-capacity cells in both demand tables are explicitly `unknown`, and their actual-minus-demand deltas are `unknown`. They are not zero: the current code does not expose a completed national built-stock census. The 63-row lab file records real entities returned by one isolated urban-core sample per city, but it is explicitly scoped to `urban-core` and `national_stock_included=false`; those samples have no district address crosswalk and cannot be summed into national stock. Each sample has a fixed population parameter of 240,000, 400–400 instantiated buildings, 3,312–3,652 residential dwellings and 5,754–6,414 modeled jobs. The population parameter is not the city population in the dossier.

Evidence trail:

- `development/world/planning.mjs:20-33` reads district baselines and city dossiers as plans. At lines 35-44, `labSample()` calls `generateCity()` once with `scope: 'urban-core'`; its own comment says sample parcel counts do not enter the national census. It reads `main.requiredUnits` at line 42, but the main settlement object is built from `settlementColumns` at lines 29-30; that column list omits `requiredUnits`. Therefore all 63 emitted per-city samples have a non-finite housing bias (0 finite), and none is a valid city-specific demand-fit check. The sample’s initial building records remain countable only as isolated preview entities.
- `site/city-lab-engine.mjs:188-228, 231-281` creates actual sample building records from developed sample plots; residential unit counts and modeled jobs are per-building fields. These are the only directly countable generated building entities tied to the planner adapter.
- `site/city2d-grid.js:4-6` switches national dimensions, and `site/city2d-cities.js:5-8` selects 10 legacy cities or 63 national map cities. `site/city2d-roam.js:75-87, 144-155` makes procedural plots, while its `expand()` path caches only generated blocks on demand; the visible national map has no traversal-backed national entity ledger.
- `site/city2d-nation.js` uses seat geometry and area envelopes for urban footprints, not the candidate per-city housing or facility totals. There is no keyed join from its generated lots to the 63 dossiers’ district demand rows.

## Legacy 10-city and Ginkgo scope

The 63-city table flags the first 10 entries in `site/city2d-cities.js` as `legacy10_city2d_block=true`: YD-XL-XLC 喜乐城, YD-XL-02 云埠市, YD-XL-03 松泽市, YD-XL-04 澄岭市, YD-XL-05 明渠市, YD-XL-06 麦塘市, YD-HT-01 海棠市, YD-HT-02 锦湾市, YD-HT-03 鹭港市, YD-HT-04 潮田市. The Ginkgo district and the established ten-city block catalogue remain in scope for comparison; this report changes no map, building generator, layout, coordinates, identities, saves or candidate world data. The lab samples retain the warm Ginkgo generator identity through the existing `building-ginkgo-*` IDs.

## Limits and next evidence needed

A valid national actual delta requires a stable settlement/district-to-Place address join plus a complete snapshot of instantiated or persistently registered building entities, unit capacity, lifecycle state and sampling boundary. The current 10-city renderer and 63-city national mode render procedural blocks lazily, while the lab’s 63 sample calls are one bounded sample per city. Until that crosswalk and snapshot exist, district actuals and district actual deltas remain unknown.
