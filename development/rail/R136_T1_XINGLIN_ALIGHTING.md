# R136 T1: no fake eastbound alighting at Xinglin Academy

The real 杏林书院 waypoint is `tram-241552488` on the north sidewalk.
It is the right side of a westbound train. On an eastbound leg (杏林广场
→ 杏林书院) the train's right side faces south, for which the station has no
registered platform. The existing generic `arrive` uses the waypoint by
name and has no direction check. To avoid suggesting or performing an
unsupported right-door exit, the ordinary journey planner and start entry
reject that particular terminal, and an already through itinerary omits
the "下一站下车" toggle on that intermediate leg. This does not add a southern
platform, alter westbound service, mutate journey persistence/payments, or
replace the different 97536aa boarding-side candidate. No other stop is
declared verified by this check.

```
CITY_NATIONAL=1 node --test tools/r136-t1-supported-alighting.test.mjs
```

Native test uses actual platform/geometry, direction catalog and real planner,
ride entry, and old intermediate alighting action excerpts. UI is a fixture;
no official boarding, train ride or deployment.
