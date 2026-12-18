# R136: switch between the actual 01 high-speed and 02 regular gate without leaving the hall

At Xile West, the old transport planner equated “not at the selected line's
gate” with “not at the station”. While at either actual gate, choosing the
other line sent interior map coordinates into the nationwide `nearest()`
lookup, dropping the hall origin. Retain only the currently open, exact
first-floor public rail room as the planner origin. Actual range, clock and
server authorization still determine boarding, not the retained hall name.
When both the hall and original clock are usable, the wrong gate's existing
line card can send a pedestrian to the actual in-room interaction anchor;
it does not click the gate or start boarding. No schedule/price/ticket/seat
is inferred from the date or decorative train. Free and paid/closed routes
remain as before. Exterior planning and Finder do not take this path.

```
CITY_NATIONAL=1 node --test tools/rail-same-hall-gate-guidance.test.mjs
```

Native Node tests existing planner/interaction handler source and original
station ID/gate coordinates, both gate directions, wrong room, no clock and
right-gate original action. Test runs with a UI/path callback double, not a
true on-site walk, boarding, or production release.
