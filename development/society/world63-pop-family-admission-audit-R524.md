# Independent 600,000 formal POP admission selection audit
Source frozen resolver from #657 already present in R524 Git f22db575fb807ecea565fac331861416cd7d3876 (resolver blob 9ab84c19af7f4edaa85c54e18a4755a2cc6a271c; actual baseline SHA-256 pinned by old test 44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6). This tool is read-only independent verification, not enrollment authority; does not create formal CID, mutate D1, employment, pay, household rights, actual familial relations or home property, or publish.

## Why the contiguous prefix was rejected
Candidate per-district prefix with G=600,000 and no occupied IDs conserves quotas but returns318,459 model-employed against frozen national expected282,994.68, all12 sectors biased +12.44–12.62%. The affine job rank (offset*37+17 modulo population, with district-specific coprime multiplier) maps first2.4% contiguous offsets predominantly into first88.8% ranked baseline; unclassified ranks undercovered. Prefix model reports200,163 household labels,202 partial containing436 admitted individuals. 16 uniform prefix blocks still max sector deviation12.62%; 32 prefix blocks max37.43%; 128 blocks improve max2.914% but break49,602 model household groups. These are comparative candidate results, no actual enrollment or worker appointment.

## Selected family-complete dispersed model
District quotas by cumulative integer proportion: q=floor(G*Pcum/25,000,000)−floor(G*Pprev/25,000,000), G=target minus **verified** linked existing count. Within each district deterministic FNV1a(district id) and unsigned xorshift32 select non-repeated blocks of15 consecutive permanent ordinals, matching frozen model household sizes3/2/4/1/5; skip entire block if any already occupied ordinal. Select floor(q/15) full blocks; the remainder r=0..14 always possible from subsets of those five complete household sizes. Deterministically select minimum runs (then lowest numeric bitmask) in another unused complete block; no family splitting required. Sort ranges and merge adjacency. Fail closed if available complete blocks insufficient; never gap-fill with an invented CID or override a prior occupant. Use actual verified linked count only; do not infer if old rows lack permanent ordinal mapping. Model family is the game's generated initial grouping, not existing or proven social relationships; parent-authorized formal initial registration may later carry this model status, but identity, current appointment, current address, kinship, duties, actual work and wages require actual formal overlay proofs and are not changed by this read-only selection.

## Full actual resolver execution, two cases
Actual Node24.24 native execution 2/2 (13.087s; 600,000+595,905 individual frozen resolver calls). In-memory read-only runner used exact frozen resolver body/baseline and actual static industry labels with unused unrelated DB functions stubbed; separately supplied repository test imports original full module. Verified every selected ordinal belongs to unique correct district; household person positions complete, statuses are model-employed/unclassified only; CID/gen/current occupation/household/attendance/home/relationship remain unverified, actualAssignment false, addedPopulation0. No production reads of private identity or writes.

|Metric|G=600,000, L=0 scenario|synthetic explicit occupied 1–4095, L=4095 fixture|
|---|---:|---:|
|Generated selected|600,000|595,905|
|Verified-linked count input (not automatically actual)|0|4,095 fixture only|
|Total admission target incl supplied linked count|600,000|600,000|
|Initial model employed|283,318|281,353|
|Initial model unclassified|316,682|314,552|
|Expected model employed from national rate|282,994.68|281,063.24|
|Complete model household groups|200,007|198,658|
|Partial groups/members|0 / 0|0 / 0|
|Merged ranges|39,328|39,075|
|Actual compact JSON bytes|778,596|773,784|
|Largest district JSON bytes|73,411|72,891|
|Maximum district quota error|0.992|0.9495|
|Maximum binary search comparisons|21|21|
|Actual added national population|0|0|

No L=4095 production inference is made. Groups contain only newly selected model households with all selected offsets; old linked existing people's actual relatives/residence unknown and counted separately. First column initial cohort by industry (role count distribution only among model-employed; 5 roles total 99,960 / 70,572 / 57,602 / 41,427 / 13,757):

|Industry|Initial model people|Deviation from 2.4% frozen national sector|
|---|---:|---:|
|Government administration|9,002|-6.87%|
|Public safety|4,875|+0.87%|
|Justice oversight|2,317|-4.11%|
|Finance insurance|15,878|+0.92%|
|Health care|21,625|-0.57%|
|Education research|26,065|+3.46%|
|Retail commerce|49,466|+0.50%|
|Manufacturing|60,872|+0.06%|
|Transport logistics|23,838|+1.50%|
|Construction property|24,446|+1.16%|
|Agriculture|33,012|-1.79%|
|Media tourism|11,922|-1.33%|

## Manifest compactness and bounded lookup
Naive each-range repeated originDistrict object raw40,225 ranges serializes2,662,035B, exceeds2MiB row. Actual grouped sorted+adjacency-merged `{districts:[{originDistrict,ordinalFirst,ordinalLast,ranges:[[first,last],...]}]}` serializes778,596B; max single district73,411B, max ranges3666, median58. Store one row per district as highway owner proposes, not40k individual rows; frozen district ordinal binary lookup ≤9 comparisons then sorted local ranges ≤12, total21, no 600k scan. Query proves selection membership only, not current civil household, verified attendance, employer assignment, ownership or wages. Validate actual production compact plan from owner's final manifest with `auditModelFamilyAdmission` before enabling; no shared model modified here.
