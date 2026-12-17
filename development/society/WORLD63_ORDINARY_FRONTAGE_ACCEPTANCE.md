# Three ordinary doors: browser acceptance route
Use a candidate deployment and only a permitted test session. These are **three** approved ordinary buildings, not a national door switch. Existing rental houses, transit stations, special venues and other south-facing doors are out of scope. No purchases, room changes, new rentals or account changes are needed.

| Site | Door / stable interior | Blocks (i, j) | Start on existing footway | Destination foot point |
| --- | --- | --- | --- | --- |
| 明渠 · 锦田渡口绣坊 | East · `road-1096601895:1` | 10004, 13161 | 8404164, 9476286 | 8404141, 9476348 |
| 潮田 · 盐浦渔家盐铺 | West · `road-277338719:1` | 5767, 3328 | 4844758.62, 2396724 | 4844759, 2396748 |
| 云埠 · 潮生公馆 | North · `road-890730573:1` | 10633, 10690 | 8932226.0006, 7696836 | 8932356.5, 7696842 |

1. At each site, walk from its footway (on mobile, repeat once with map-tap automatic walking). Approach the certified foot point without crossing a road or a wall. The building action must not trigger at the former south point. The player must stand at the new door, not teleport from a step in the path.
2. From overhead, look for the apron aligned with the appropriate wall and the former south façade without an entrance. Rotate to face the new wall: the proper façade appears. Repeat in first person facing toward, then away from, the same wall. No duplicate door appears on the opposite side from any camera.
3. Use the ordinary building action; note the expected interior ID and level 1. Exit through the standard indoor exit; after the transition the player returns to the exact new exterior door. Re-enter, exit and go to a neighboring stop, verifying its entrance remains where it was.
4. In the test session, refresh or switch apps **after exiting**; leave and revisit the district. Exercise an outside saved position at the former south location if the test harness supports it: progress remains at the saved exterior coordinates; walk manually to the correct new entrance. The entrance does not change under a second load. This does not claim that arbitrary indoor saves automatically rehydrate an uncached venue.
5. Record mobile and desktop captures, at least one session at dusk, for the old point, the corrected approach, and the standard exit. Any duplicate door, unreachable path, unapproved changed venue or mismatched room ID blocks publication.

The automatic test `CITY_NATIONAL=1 node --test tools/city2d-ordinary-frontage-cache.test.mjs` traverses the actual tile LRU on generated map data. It is not a substitute for the browser session above.

The separate automatic test `CITY_NATIONAL=1 node --test tools/city2d-ordinary-frontage-old-save-route.test.mjs` runs the shipped walking segment planner with no active traffic in the scene after loading old south coordinates from cold tiles. The east and north routes are respectively 13.33 m and 28.48 m. On the earlier candidate without the preference, the west route was 10.21 m and included about 1.75 m tagged as carriageway. The current test expects the preferred route to stay out of marked road lanes; the fallback is not sidewalk-only. This regression does not exercise live network or moving-vehicle behavior.

The west shop also has a verified 28.88 m off-carriageway alternative within its current block. The six-unit local graph and swept walking hull stay out of vehicle lanes and parking bays; no crossing is needed. The ten-unit strictly off-road graph could not find the narrower gap. See `CITY_NATIONAL=1 node --test tools/city2d-west-shop-off-road-detour.test.mjs`. This is a verified alternative for the old exterior save, **not** an automated planner preference or a claim that the entire route is a painted sidewalk. Do not move the saved exterior point or door to introduce it.

For the bounded west-door preference, start exactly at the old save foot point. In the unchanged map and clear scene the existing guide now selects the 28.88 m off-carriageway detour; tap Stop or take manual control normally. With the detour blocked, verify the guide reports it is using the ordinary path and to watch for vehicles. The original 10.21 m comparison is evidence for that fallback, not a claim of sidewalk-only entry. No preference is selected even one world unit away from that stored starting coordinate, or for a different target.
