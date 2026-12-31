# MACRO-01–06 Verification

## Handoff

- Repository: `gulingfeng365/xile-shop`
- Development branch: `team/macro-v1`
- Required starting commit: `dc73b569e202a1ab5934df95b702a7da2d788714`
- PR17 engine inherited from `work/macro-national@1998307` through merge `8bb04ae0d6aaf7a254bd24ff7bd2da6f9ca03926`; existing national, population, economy, fiscal, food, housing, and statistics code was extended rather than recreated.
- National fixture: 12 states, 63 cities, 296 districts; 25,000,000 candidate residents.
- The 63 administrative-city populations include their full districts and sum to 25,000,000. Within those administrative totals, urban residents are 19,289,129 and rural residents are 5,710,871; each administrative city satisfies `population = urban + rural`. These settlement counts are kept separate from administrative-city population.

## Verification

| Check | Result |
| --- | --- |
| `node --test --test-concurrency=1 development/macro/*.test.mjs development/macro/territories/*.test.mjs` | 184 passed, 0 failed |
| `python tools/world/verify.py` | PASS; 350,000 km², 25,000,000 residents, 10,879,469 units, 3,374,342 buildings |
| 12/60/120-month candidate recovery matrix | `deterministic=true`, `idempotent=true`; all population, urban/rural, 296-district, household, housing, and parent-territory closure checks passed |
| XL-01-R2 candidate Demand fixture | 296 district rows; resident, urban, rural and core values are persons; `units` are dwelling units; `ruralHouseholds` is `null`/`unknown` in household-count units because no measured rural household-count source exists |
| Birth/death and migration integration | Births and deaths reproduce from the same 296-district seed; monthly population equals prior population plus births and inflows minus deaths and outflows. A balanced district move updates city and migration flows and remains idempotent after JSON checkpoint restoration |

### Long-run candidate matrix

Benchmark command: `node --expose-gc` with `runMacroRecoveryBenchmark({ months: [12, 60, 120], baselineSource: 'candidate', inputAssemblyBatchSize: 32 })`. Each duration ran both continuously and with a JSON checkpoint at its midpoint. Recovered and continuous summary hashes matched for all durations.

| Months | End period | Continuous | Recovered | Checkpoint | Peak RSS continuous / recovered |
| ---: | --- | ---: | ---: | ---: | ---: |
| 12 | 2026-12 | 6.18 s | 6.07 s | 15.1 MiB | 0.50 / 0.58 GiB |
| 60 | 2030-12 | 72.20 s | 71.76 s | 60.7 MiB | 1.42 / 1.79 GiB |
| 120 | 2035-12 | 245.51 s | 268.30 s | 117.9 MiB | 2.55 / 2.87 GiB |

The migration integration test moved one 25–44-year-old from an urban source district to a rural destination at the February 2026 period boundary. National population remained unchanged; source/destination stocks, urban/rural counts, city stocks, and in/out migration flows matched the movement. After JSON checkpoint restoration, replaying the same period applied no second move.

The XL-01-R2 fixture is explicitly `candidate` with `productionApproved: false` and source revision `XL-GEO-1.0-rc1`. It keeps the administrative district population separate from urban/rural residence counts. `ruralHouseholds` means the count of rural resident households, measured in households; it stays `null`/`unknown` because the available settlement files describe household size, occupancy, and dwelling demand rather than a measured household count. No voter fields feed population or household counts.

At month 120, total population was 23,926,083 (urban 18,470,658; rural 5,455,425). Household aggregate population differed from the integer population count by approximately 0.000001 person due to floating-point summation. The cross-module check allows at most 0.01 person; the largest observed residual across the matrix was approximately 0.000019 person. Housing and urban/rural counts closed exactly.

## Boundaries and remaining inputs

- The 25-million-person input is an isolated candidate baseline assembled from the approved-shape 1/12/63/296 hierarchy. It does not establish that production GEO population data is connected.
- The candidate ID set remains a comparison fixture until GEO supplies the stable ID crosswalk. Candidate model household estimates used by the simulator are separate from the unknown rural household-count field.
- MACRO accepts sanitized LIFE employment and transport aggregates, CITY housing inputs, and explicit SHARK receipt/policy contracts. Production runs still require those owners' real input feeds and certified units.
- Formal money issuance, bank balances, and transaction execution remain SHARK-owned. MACRO computes aggregate economic, demographic, household, housing, employment, supply, fiscal, and statistical outcomes; adapters reject missing or ambiguous receipt units.
- No production activation or publication was performed.
