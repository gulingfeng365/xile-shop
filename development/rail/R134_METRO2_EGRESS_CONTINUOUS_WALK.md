# Metro 2 final segment, continuous movement preflight

This supplement to `acef5e0` changes no product files. It starts with
an existing completed Metro 2 cabin→station arrival scenario at the
official City Hall exit. The test injects the real generated exterior
door on the existing exit callback; it does not replay actual boarding,
rail time or account actions. The tested pieces are the product Metro
exit/receipt gate, connector recheck, foot-path planner, journey guide,
per-axis walk collision and step loop, and final destination threshold.

The test loads the actual R134 map modules and city-centre geometry
without vehicles blocking an individual step. Actual starting/stopping
points are the generated City Hall metro exterior (7894120,8350068)
and separate City Hall building entrance (7893670,8350040). A wrong trip
receipt keeps the original interior position; the matching fixture receipt
is required first. After the exit callback the first movement remains
within one normal simulated frame of the genuine station door and
cannot report destination arrival. Then each accepted rendered footpoint
must be walkable, until less than the existing 16-world-unit destination
threshold. This is not a line-of-sight proof or teleport to the target.

Native Node with the R134 modules through a local module loader:
one test passed. The verified static connection was 450.8703 map units
and the actual waypoint simulation walked 499.2977 map units in 170
nonzero 16ms frames; largest step 2.9600 map units, finishing 15.8400
units from the building door. This is not a measured trip or walking
duration on the live site. Run the saved equivalent with
`node --test tools/r134-metro2-egress-continuous-walk.test.mjs`.
Actual mobile browser, active traffic and real Metro entry/boarding
were not tested. No deployment, ticket, payment or account writes.
