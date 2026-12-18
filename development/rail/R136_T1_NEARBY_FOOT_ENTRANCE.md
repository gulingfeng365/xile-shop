# R136: walking to the actual Xinglin T1 platform from Nearby

The official coach catalogue is not a physical long-distance passenger
schedule. This does not add a coach, timetable, passenger-right change,
payment API, or bus-server functionality.

In Find Place → Nearby, the generic street list excludes every tram point
without adding back this surveyed one. Within the existing distance/ranking
limits, restore only 杏林书院 T1's registered northern pedestrian frontage
`tram-241552488` at (7899922,8349061). It is labelled “步行”; clicking
re-resolves the actual platform and walks there even if the public-transport
filter was last checked. No boarding or side change is attempted. This
does not represent an eastbound southern platform; platform access and
service authority remain independent.

```
CITY_NATIONAL=1 node --test tools/r136-t1-nearby-foot-entrance.test.mjs
```

Runs the actual Nearby row and destination/walk selection source with a
button double. Also runs the real national terrain, original stop, collision
map and walking path from (7899832,8349057), staying on the north side and
ending within the original walking arrival radius. Missing/changed original
point does not redirect. No game was opened at the official site; button
visibility alongside real competing nearby entries and the end-to-end map
walk remain for website QA.
