# R136 G102: mark the real aisle between its two accessible ends

Use the existing room and central aisle, with the painted end boundaries
at y=48 and y=519. A player on the aisle immediately inside an end can
toggle real wayfinding arrows to the opposite end using the existing rail
options. The nominal line boundary is not a door to a second playable
room; there is no authoritative adjacent car or a numbered passenger car
assignment. No coordinate, seat, train, fare or permission is written.

The original aisle is traversable from (420,68) to (420,506); each painted
end boundary is not walkable. The result is mirrored at both ends, using
actual map coordinates and the normal cabin projection. A missing clock,
another generation, confirmed arrival, exterior, and viewing through a
window all clear the overlay. No second pass/door is created.

```
CITY_NATIONAL=1 node --test tools/r136-g102-aisle-guide.test.mjs
```
Node runs the real original collision, canvas renderer with a recording
canvas and rail controls with a DOM double. It does not verify actual
phone viewport, true driving, browser movement or deployment.
