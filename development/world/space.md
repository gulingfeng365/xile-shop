# Space v1 · Offline candidate adapter

`space.mjs` exposes read-only geography from `design/world` to CITY, MACRO,
LIFE and VISUAL. It is an offline adapter; it does not call a production API,
write records, move residents, schedule journeys or create identity/time data.

The dataset is `XL-GEO-1.0-rc1`, status `candidate`, source baseline
`29443bf41dfeb875bdc73ddce055bd716cdcbde9`. Its frame is `XL-KM-SE-1`:
the origin is the national bounding box's northwest corner, east is positive x,
south is positive y, and coordinates are planar kilometres, not longitude and
latitude. Map units are kilometres multiplied by 24,000.

Every query takes `{eventId, clock}`. `eventId` and the `worldMs`/`revision`/
`paused`/`rate` fields must come from the caller and authoritative Clock
provider. Space validates each field before looking up the requested data and returns
the event ID and world time. Offline RC1 fixtures require rate 50 when running
and rate 0 when paused. Dual-phase runtime clocks are outside this adapter.

```js
import {getSettlementSpace, getTile, toMap} from './space.mjs';

const context = {eventId: requestId, clock: authoritativeWorldClock};
const place = getSettlementSpace('YD-XL-XLC/main/0001', context);
const tile = getTile(place.eastKm, place.southKm, context);
const mapXY = toMap([place.eastKm, place.southKm]);
```

`getSettlementSpace` returns the Space v1 settlement row with a closed outer
ring in local kilometres. `getDistrictBoundary` preserves Polygon or
MultiPolygon topology as GeoJSON; `districtAt` returns all matching district
IDs and leaves an exact shared-border match ambiguous. `getTile` follows
`floor(eastKm/16)` and `floor(southKm/16)`. `getRoute` exposes candidate path
geometry only; journey execution and traffic state belong to LIFE.

Rounding map coordinates to integer units has a maximum per-axis error of
`0.5 / 24000 km` (20.833 mm). The national boundary is separate from the
administrative `areas` layer. The current index covers land tiles only; the
coastal shipping candidates extend to y = -10 km and need a separate marine
index contract if a consumer needs offshore queries.

The current contract row's `polygon: float[][]` describes settlement outer
rings. Administrative boundaries can be MultiPolygons, so consumers should use
`getDistrictBoundary().geometry` for district shapes rather than flattening a
MultiPolygon into the settlement polygon field.

Within the bounding box, each tile includes its key and six array layers
(`areas`, `settlements`, `terrain`, `roads`, `landmarks`, `water`). Missing
layers are empty arrays, including on cells with no indexed features.
Each read owns its arrays. An out-of-bounds lookup returns null. Water
features in the land index do not extend the offshore search domain.

Coordinate conversions require two finite values. Conversion to map units
rejects unsafe integers after scaling. Negative coastal route coordinates
remain valid inputs. The transport and scale files must both be RC1
candidates using the same frame.
