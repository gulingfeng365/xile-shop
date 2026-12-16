# CITY-02 housing and commercial capacity audit

## Scope and source basis

Branch: `agents/city-02`, based on `dc73b569`. PR16 head reviewed: `824ef18` (`refs/remotes/pr/16`). Before this change, `site/city-lab-engine.mjs` had no diff between the handoff baseline and PR16. PR16's broader tree diff does not change that file; its city-simulation test asserts that mega-scope population remains 24,000,000, so this patch preserves the existing 50/500/5000 scale inputs.

The national source is still candidate data. In `design/world/cities/YD-XL-XLC.json`, 喜乐城 has 3,000,000 residents, 1,342,690 housing units and 1,559,999 jobs. Its main settlement has 2,160,000 residents, a 2.319 person household, 94% target occupancy, 990,911 units, 2,160,047 resident capacity, and 1,144,800 jobs. Its housing types use 2 floors × 1 unit for a detached house, 6 × 4 for a mid-rise, and 25 × 6 for a tower. These values inform the sandbox assumptions; they are not production values or a direct input to this generator.

## Bounded engine changes

`site/city-lab-engine.mjs` now records each building's dwelling type, housing floors and units per floor, commercial floors, job capacity and jobs per floor. Rural and village detached houses count as one dwelling for the whole two-floor structure. Residential-mixed urban buildings put one floor to commercial use and count apartments on the remaining floors. Apartment capacity uses four units per residential floor; commercial capacity retains the existing six jobs per floor.

Demand uses the documented 2.319 household size and 94% occupancy target, and metrics now expose built housing units, required units, the unit shortfall at target occupancy, vacant units, unhoused households, resident capacity, job capacity, vacant jobs and job shortfall. Capacity comes from buildings with `completed`, `active` or `maintenance` status. Projects and reserved plots do not contribute until a building is completed. A completed project now uses the same floor count that was approved, so its built capacity matches its approved design. The existing population/job scale inputs, roads, plot grid, formal geography and shared contracts remain unchanged.

## Seeded capacity audit

The generated counts below use seed `city-02-audit`. Required units are `ceil(households / 0.94)`. Resident capacity at target occupancy is `round(built units × 2.319 × 0.94)`. Job coverage is built job capacity divided by the configured job demand. These are generated sample counts for each engine scope, not city-wide housing or employment totals.

| Scope | Population demand | Households | Job demand | Built buildings | Built homes / units required | Residents supported at 94% | Built job capacity | Home coverage of 94% target | Job coverage |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| urban-core (50) | 240,000 | 103,493 | 132,500 | 400 | 2,824 / 110,099 | 6,156 | 6,930 | 2.565% | 5.230% |
| region (500) | 2,400,000 | 1,034,929 | 1,325,000 | 649 | 5,956 / 1,100,989 | 12,983 | 7,584 | 0.541% | 0.572% |
| mega (5,000) | 24,000,000 | 10,349,288 | 13,250,000 | 2,512 | 25,358 / 11,009,881 | 55,277 | 14,646 | 0.230% | 0.111% |

Commercial capacity is tallied separately from housing. Under the same seed, built job capacity by use is:

| Scope | Retail | Office | Residential-mixed | Education | Healthcare | Total |
|---|---:|---:|---:|---:|---:|---:|
| urban-core | 1,200 | 3,444 | 876 | 732 | 678 | 6,930 |
| region | 1,848 | 2,916 | 726 | 1,596 | 498 | 7,584 |
| mega | 5,940 | 2,196 | 546 | 5,556 | 408 | 14,646 |

The audit confirms the core unresolved mismatch: the engine's configured scope demand is not supported by its generated building stock. The region sample has 5,956 built homes against about 1.10 million homes required at the candidate occupancy target, plus 7,584 jobs of capacity against 1.325 million job demand. I kept the scale values because PR16 asserts them and because changing them to match this small sample would make the sandbox population cease to represent its configured scope. Filling the gap requires an authoritative sample-to-city mapping and a city-scale parcel/building model; fabricating floors or treating projects as built would misstate capacity.

## Interior and validation gaps

PR16's interior generator currently divides residential `units` by total building `floors` and does not read the new `residentialFloors` / `commercialFloors` fields. Mixed-use job capacity is represented in the building data, but the ground floor is not yet given a separate commercial interior. This should be coordinated with CITY-05 before those floor labels are used for interior access.

Older local city-lab snapshots are accepted by the existing restore path and do not receive a migration for the new capacity fields or corrected detached-home counts. New generation and newly completed buildings use the corrected accounting; migration of old snapshots is outside this task.

## Commands and results

`node --check site/city-lab-engine.mjs` passed. `git diff --check` passed. No test suite or browser preview was run; there is no city-lab test suite in this worktree, and the requested national and visual suites do not exercise this module. PR16's city-simulation tests were inspected but not run in this branch.

The inline seeded audit command used the generator for all three scopes, printed the metrics in the tables above, then advanced urban-core by one year to verify project separation. Result: first project `project-ginkgo-lab-009` remained planned, had no building entity, and did not change housing or job capacity.

```sh
node --input-type=module - <<'NODE'
import { generateCity, advanceCity, constants } from './site/city-lab-engine.mjs';
for (const scope of ['urban-core','region','mega']) {
  const city = generateCity({ scope, seed: 'city-02-audit' });
  const required = Math.ceil(city.metrics.households / city.metrics.targetHousingOccupancy);
  const jobsByUse = Object.groupBy(city.buildings, b => b.use);
  console.log(JSON.stringify({ scope, population: city.metrics.population,
    households: city.metrics.households, jobs: city.metrics.jobs,
    builtBuildings: city.buildings.length, housingUnits: city.metrics.housingUnits,
    requiredUnits: required, homeCoveragePct: Number((100 * city.metrics.housingUnits / required).toFixed(3)),
    jobCoveragePct: Number((100 * city.metrics.jobCapacity / city.metrics.jobs).toFixed(3)),
    residentCapacityAtTarget: city.metrics.targetResidentCapacity,
    jobCapacity: city.metrics.jobCapacity, housingShortfall: city.metrics.housingShortfall,
    jobShortfall: city.metrics.jobShortfall,
    jobsByUse: Object.fromEntries(Object.entries(jobsByUse).map(([use, bs]) =>
      [use, bs.reduce((sum, b) => sum + b.jobCapacity, 0)])) }));
}
const initial = generateCity({ scope: 'urban-core', seed: 'city-02-audit' });
const next = advanceCity(initial, { worldMs: constants.WORLD_YEAR_MS, rate: constants.RATE }).state;
const plan = next.projects.find(project => project.stage === 'planned');
console.log(JSON.stringify({ projectId: plan?.projectId,
  planHasBuilding: next.buildings.some(building => building.buildingId === plan?.buildingId),
  plannedStockUnchanged: next.metrics.housingUnits === initial.metrics.housingUnits &&
    next.metrics.jobCapacity === initial.metrics.jobCapacity }));
NODE
```
