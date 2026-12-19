# R136 Xinglin Academy north tram plaque

The existing 杏林书院 tram pole's painted board occupies local pixels
522–597, north-foot-y−63 through north-foot-y−32. The registered map hit
box begins at 530 and north-foot-y−60. Tapping the actual left/top painted
edge previously gave the generic point walk, not the north tram entrance.
Use the board's existing rendering footprint as an extra hit only when
that board is actually shown and the original surveyed foot point exists.
All existing hits, routes, stop feet, and timetable/vehicle logic are
unchanged. The south side is not added, and this is neither a directional
boarding policy nor a ticket/ride restoration.

`CITY_NATIONAL=1 node --test tools/r136-xinglin-north-tram-plaque.test.mjs`

Test draws the original map block with a canvas-double, invokes the original
canvas picker with a local path callback, and verifies the resulting ID and
actual position. It does not claim a true tap, path run or ride.

Site acceptance after eventual publication: with the normal flat map at
杏林书院 tap the left-colored edge of the north `T · 电车` sign. It should select
the same real north entrance as the center of the sign. An off-sign tap or
rotated view should not gain this extra target. No need to board or transact.