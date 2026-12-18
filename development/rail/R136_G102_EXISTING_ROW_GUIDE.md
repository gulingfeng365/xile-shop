# R136: G102 existing seat-row guide

The formal public terminal has no confirmed continuity authority at a
refresh: first-floor `subway(tile)` writes transient UI variables, and
`society_presence` writes transient account-level position samples supplied
by the client. Its existence is not a station-entry receipt, exact native
CID/generation or proof of a still-current presence. Neither is the street
visual cache. This change leaves station/refresh logic untouched.

In the existing verified G102 cabin, stand in the center aisle beside an
existing painted row. Open the existing train options and select “查看本排座号”.
The row number and letters come from the identical geometry as the seats
and reset when you leave that row. This is wayfinding, never a purchase,
reservation, occupancy claim or sit command. Outer follow/window viewing,
wrong train or character generation, unavailable clock, or verified arrival
cannot use the guide. It does not change a guard, track, vehicle state or
position.

```
CITY_NATIONAL=1 node --test tools/g102-existing-seat-row-guide.test.mjs
```

Node source-entry fixture uses the actual DOM-renderer excerpt, actual G102
row coordinates both ways, and a synthetic verified journey. Actual
Chromium/official website and full responsive visual acceptance not run.
