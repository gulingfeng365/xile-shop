# R137 ordinary-car source versus viewport draw eligibility

`CITY_NATIONAL=1 node --test development/society/world63-r137-car-viewport-retention.test.mjs` from this development checkpoint. This uses committed R137-line sources, real 杏花商街 tile 241489994, stable ordinary route id h11593/9427/-1, production main-map clip expression, real orbit actor consumer, and a Canvas-call stub. It is not browser or production acceptance.

- 320×1120 at camera sight point (7894190,8347242): 0°→90°→180°→0°, motion ms 295741–295816 in 25ms ticks. Exactly one draw per input; same vehicle class and same route at ≤6.5 map units per tick.
- Fixed yaw: translate the same narrow window west by 240 world units, not across the tile boundary. The live vehicle still exists in the ordinary traffic solver, but the main-map clip rejects the draw; translate the window back and the same route and class draw again. This is legitimate cropping, not visual disappearance while in view or loss of ownership.
- Ordinary schedule routes are not private title/vehicle keys. No ownership, vehicle instantiation, parking, production read/write, camera/solver change or takeover action in this test.
- Distinct from the prior route/tile-border discontinuity. This result does not clear the apron/courier cases or indicate that remaining discontinuities are gone.
