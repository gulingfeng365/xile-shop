# XL-32 public services: district school baseline audit (independent)

Baseline `9c5d402c75384ee11a1f0ecb1d07ebba140e3930` (R590 formal). The #32 public-services claim reserves district-services and district-homes runtime modules, existing residential interfaces and designated shared entry points. This branch deliberately changes none of them. Its offline audit is a reproducible input for deciding where to inspect potential district education gaps. It makes no production writes, no capacity allocations, no role/identity changes, and does not publish a site.

```sh
CITY_NATIONAL=1 node tools/xl32-school-district-audit.mjs > district-school-audit.json
CITY_NATIONAL=1 node --test tools/xl32-school-district-audit.test.mjs tools/national-schools.test.mjs
```

Observed 296 district rows; baseline district counts total 25,000,000. The pinned processed-world age evidence covers only 600,000 admitted people at world version 3591 (49,759 primary-school age). Do not extrapolate births or incomes for the remaining population. In the current Git-generated map all 1,134 existing school catalogue sites have matching education lots, school IDs and entrances resolving to districts; 233 districts have some primary-age people in the historical admitted cohort but no mapped primary-school entrance. This is not proof of a school seat shortage: younger/older needs, newer age and income distributions, school enrollment, campus capacity and cross-district catchments remain separate. A physical building is not an actual seat, staffed facility or operational admission. No public service outside education was changed. Use the JSON's per-stage existing campus counts and historical age counts as candidate-planning evidence only; compare against the separate district-public-services work before any integration.
