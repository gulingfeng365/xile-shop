# CITY-03: Schools, health services, and government places

Audit performed on baseline `dc73b569` (`handoff/six-teams-v1`). The geography and service figures below are candidate planning data, not production records. This report keeps planned capacities separate from the places currently emitted by LIFE.

## Findings

### Ginkgo Middle School staffing

There is no authoritative resident-to-staff ratio for Ginkgo Middle School in the current interfaces. The legacy school has no `firm`, school capacity, student roster, or employee assignment. The default daytime interior renderer creates one synthetic staff character and seven learner-like crowd characters for an education lot (a visible 7:1 scene ratio); those characters are decorative scene agents, not an enrollment or payroll count. See `site/city2d-crowd.js:47-64,250-263` and `site/city2d-geometry.js`.

The closest candidate labor input is sector 5, “Education and research.” For YD-XL-XLC, it allocates 112,374 workers against 3,000,000 residents and 480,371 planned pupils: 26.7 residents or 4.27 planned pupils per sector worker. This combines education with research and has no join to Ginkgo Middle School, so it cannot serve as that school's staffing ratio. The sector definition and candidate workforce aggregation are in `site/city2d-jobs.js:12,34` and `site/city2d-employment.js:6-30`.

National LIFE creates 18 interactive school venues per city (six stages × three ranks; 1,134 total). Each venue has a stage, rank, quality, and entrance, but no seat or employee fields (`site/city2d-schools.js:13-24`). By comparison, the city-level planning input calls for 580 school facilities plus 15 district-shared facilities. These are different representations; the 18 interactive schools must not be counted as the 595 capacity-planned facilities.

### Candidate capacity versus demand

The candidate formulas assign 850 pupil seats per basic school and 60 clinic visits per day. Demand is `ceil(population × 0.16)` pupil seats and `ceil(population × 0.012)` clinic visits/day. Settlement counts use a population load and an area/radius estimate: 5,100 residents and 2 km for schools; 4,800 residents and 3 km for clinics; 75,000 residents and 8 km for hospitals. District totals add shared schools or clinics to meet aggregate demand (`tools/world/settlements.py:49-70`, `tools/world/ledger.py:72-81`).

| Candidate sample | Residents (urban / rural) | School seats / pupil demand | Clinic visits/day / demand | Hospitals counted |
|---|---:|---:|---:|---:|
| YD-XL-XLC-YX, dense district | 2,342,670 (2,327,447 / 15,223) | 397,800 / 374,855 (1.061×) | 30,300 / 28,142 (1.077×) | 31 |
| YD-XL-XLC-SQ, mixed district | 153,014 (73,812 / 79,202) | 24,650 / 24,575 (1.003×; includes 8 shared schools) | 5,880 / 1,928 (3.050×) | 0 |
| YD-BC-04, rural city | 40,000 (17,112 / 22,888) | 7,650 / 6,456 (1.185×) | 840 / 534 (1.573×) | 0 |
| YD-BC-04-D04, mostly rural district | 8,074 (1,282 / 6,792) | 1,700 / 1,310 (1.298×; includes 2 shared schools) | 240 / 111 (2.162×) | 0 |

The citywide YD-XL-XLC candidate totals are 505,750 seats / 480,371 pupil demand (1.053×), 51,960 clinic visits/day / 36,360 demand (1.429×), and 31 hospitals counted. Across the archived candidate table, all 296 districts and 63 cities pass the numeric seat and clinic-visit inequalities; the narrowest margins are YD-YL-03-D03 at 3,400 / 3,400 school seats and YD-QL-05-D02 at 240 / 235 clinic visits/day.

Small settlements are not individually guaranteed a school or clinic. For example, `YD-BC-04/village/0003` has 43 residents, demand of 7 pupil seats and 1 clinic visit/day, and zero local school or clinic facilities. It is pooled into its district's service plan. Its rural road record reaches the district service hub, YD-BC-04/main/0001, over 44.665 km. This demonstrates road linkage to a hub, not a nearby school or clinic entrance.

The hospital metric is only a facility count. No bed count, bed occupancy, inpatient demand, or hospital-to-LIFE capacity binding exists in the candidate data, so hospital capacity cannot be validated from the reported 31/17/0 counts.

### Service radius and entrances

The 2 km school, 3 km clinic, and 8 km hospital values are used to estimate how many facilities a settlement needs from its area and slope. The data records counts per settlement, not individual facility coordinates or doors. District-shared facilities likewise have counts but no mapped address. Actual nearest-facility radius and walking reach therefore remain unverified.

National school sites and all three federal office landmarks do have registered map stops. The entrance tests passed for all 1,134 school venues; the government test resolved the three federal stops and the 372-territory directory hierarchy. These checks validate map entrance markers and building geometry, not a resident's route to the nearest capacity-planned institution. Rural feeder roads terminate at service hubs, not at a specific school or clinic.

### Government places

`site/city2d-institutions.js:65-84` builds a virtual directory for each territory; it does not attach staffing, capacity, or a building address to each agency. Its physical `landmarks` list places three federal buildings—assembly, president, and government—at map stops (`:86-93`). The directory hierarchy and its coordination references pass `tools/national-map.test.mjs`; state, city, and district office locations are not individually established by this module.

## Reproducible checks

Run the school, government-marker, facade, and works regressions from the repository root:

```sh
CITY_NATIONAL=1 node --test tools/national-works.test.mjs tools/national-schools.test.mjs tools/city2d-facades.test.mjs tools/national-map.test.mjs
```

Result in this worktree: **22 passed, 0 failed, 0 skipped**. This includes the all-campus entrance assertion in `tools/national-schools.test.mjs:10-19`, federal landmark stops in `tools/national-map.test.mjs:109-122`, and campus facade checks in `tools/city2d-facades.test.mjs:35-40`.

The original Ginkgo campus was also entered from the real `/life` route in the isolated preview, on desktop and touch:

```sh
ENTER=1 node tools/with-society-preview.mjs python tools/test-ginkgo-campus.py
ENTER=1 MOBILE=1 node tools/with-society-preview.mjs python tools/test-ginkgo-campus.py
```

Both reached `school`, asserted floor 1, and reported `走近讲台互动，右下角可上楼。 []` (no page errors). The managed previews left no preview process or new listener after either run.

The all-district/city capacity inequality can be reproduced without extra packages:

```sh
python - <<'PY'
import json
from pathlib import Path
rows = json.loads(Path('design/world/regions.json').read_text())
for tier, expected in [('district', 296), ('city', 63)]:
    group = [q for q in rows if q['tier'] == tier]
    assert len(group) == expected
    assert all(q['schoolSeats'] >= q['pupilDemand'] for q in group)
    assert all(q['clinicVisitsDay'] >= q['clinicDemand'] for q in group)
    print(tier, len(group), 'rows pass')
PY
```

Result: `district 296 rows pass`; `city 63 rows pass`. The full geographic verifier, `python tools/world/verify.py`, could not start in this environment because the Python `shapely` package is not installed (`ModuleNotFoundError: No module named 'shapely'`).

To reproduce the unbound sector-5 workforce comparison for Ginkgo's city:

```sh
CITY_NATIONAL=1 node --input-type=module - <<'JS'
import {readFileSync} from 'node:fs';
import {byCity} from './site/city2d-employment.js';
const rows = new Map(JSON.parse(readFileSync('./design/world/regions.json', 'utf8')).map(q => [q.id, q]));
const city = rows.get('YD-XL-XLC');
const education = byCity[0].find(q => q.sector === 5);
console.log({workers: education.workers,
  residentsPerWorker: +(city.population / education.workers).toFixed(1),
  pupilDemandPerWorker: +(city.pupilDemand / education.workers).toFixed(2)});
JS
```

Result: `{ workers: 112374, residentsPerWorker: 26.7, pupilDemandPerWorker: 4.27 }`. This is a workforce-sector comparison only, not a Ginkgo staff ratio.

## Scope decision and remaining work

No source change was made to `site/city2d-institutions.js`: it owns a directory and federal landmarks, while seat and clinic visit capacities are calculated in candidate geography data. Inventing a Ginkgo staff roster, hospital bed capacity, or facility-to-door assignment here would create unsupported counts and conflate planned demand with placed LIFE entities.

To close the remaining checks, an approved facility adapter needs stable facility IDs, coordinates and entrance-road IDs, school seat/staff capacities, clinic daily visit capacity, and hospital bed/demand fields. District-shared facilities need actual locations before their radius can be measured. All of these values should remain candidate-only until the formal geography and migration review is complete.
