# Existing bakery room redistribution, source only

The signed map has 77 original food-retail-production buildings (72 two-storey, five three-storey), not a new population or right. This candidate reuses the #2502 exact national profile evidence and original #1449 D planning examples, not legally required dimensions. It retains the 460×368u ground plate, all six native room IDs, door and point coordinates, entry/core, original upper floors, fixture types/dimensions/indices, design 8 visitor places, and original building/floor IDs. Two non-load-bearing partitions are proposed 24u farther right; three furniture positions change in the drawing only.

Native static calculation: stock 21→27 m², checkout 21→27, bakery 43 and sales 43 unchanged, sanitary 21→15 (reference 12), seating 21→15 with all 4 bench markers retained. Remaining D example shortfalls 1 stock, 3 checkout, 2 prep. No asserted oven, food safety, receiving, operation, legal ownership or actual customer occupancy. Aggregate ground GFA 293.8889 m² and room net 170 m² unchanged; actor-clear walkable area 162.1493→159.3802 m². Original and candidate paths to all six rooms and core checked in both directions using native static collision geometry at radius8. Wrong source spec and truncated original proof rejected. No local game/server or alternate runtime used. 

Reproduce from the verified original signed artifact and source versions:
```js
import { readFileSync } from 'node:fs';
import { reviewBakerySamePlateSource } from './bakery-same-plate-native-candidate.mjs';
const report = reviewBakerySamePlateSource({
  parentRoot: './rail-map',
  priorCompressed: readFileSync('./evidence/public-commercial-scale-v1.json.gzip.b64','utf8').trim()
});
```
Use the real signed parent artifact and exact pinned native source. No newer geometry or historical profile substitution. This output is an unsigned source candidate; it does not authorize real construction, formal IDs, migration, release, or official operation. Original rights, external site, doors, parking, stores and all other data are untouched. Actual physical and operating approvals and official website acceptance are separate.
