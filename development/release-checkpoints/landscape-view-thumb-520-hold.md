# HOLD: isolate fullscreen landscape interaction vs right turn

This is an offline fixture, not an Android or browser pass, and not a product
change. It uses the existing world markup and CSS from the R134 archive mirror;
the only new rules are in the fixture. No driving, app login, account action
or real highway is involved. Do not use it as a substitute for official acceptance.

Baseline narrow reference: 520×200 coarse landscape, regular map in screen
presentation and view menu expanded, no insets. At world width 392, right-turn
bounds x336–380/y104–148 can cover the interaction centre x360/y115 (thumb
button x338–382/y93–137). Row z6 covers thumb z3.

Test one layout only: align zoom and rotate rows 106px from the right edge,
at y55 and y100. Preserve 44px targets and original DOM/Tab order. Move no
canvas or service sidebar and hide no controls; the decorative shared backing is
removed within the isolated draft only. At baseline dimensions, zoom ends at y99
and rotation ends y144, nominally one pixel before the bottom tools and four
pixels to the left of the thumb. These are fragile estimates, not measured hits.

`node tools/render-world63-landscape-view-thumb.mjs > /path/to/private-fixture.html`.
On the one authorized isolated browser, use 520×200 and a coarse pointer.
The page does not have real game zoom. Clicking zoom-out only changes the fixture
label to 90%. Compare `inspect520().report` wide rect/center results and then
actual tapped right and interaction counters. Check ordinary empty state,
walking marker, and the longer ordinary approximate marker (`select520({marker:'ordinary',zoomed:true})`).
The ordinary marker normally begins at y53 and can enter the relocated zoom area;
if either marker or any existing control intersects, HOLD rather than hiding it.
No hardware keyboard result is claimed by equality of DOM order; manual Tab is
still required if available. At any other viewport, including below 520×200,
the fixture rules do not apply. Safe-area reductions and text expansion require
checking the actual viewport separately. Preserve the untouched highway side
grid and its four existing buttons.
