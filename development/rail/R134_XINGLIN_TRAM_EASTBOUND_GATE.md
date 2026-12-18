# Xinglin Academy eastbound admission checks actual platform availability

The R134 generated map at 杏林书院 (杏林 T1) has exactly one
existing `tram-241552488` board point, at (7899922,8349061).
It is on the north side. There is a south sidewalk, but the map has
no surveyed southern boarding entrance attached to a verified
right-side door of the eastbound train. Walking pavement is not a
platform or a door receipt.

The previous shared north gate returned eligible in either direction.
This independent product patch applies only to formal eastbound boarding
from this station. It exits the existing planner before offering an
upper/boarding action and rejects the same leg at the shared boarding
predicate. It preserves the original westbound boarding and its north
footpoint, eastbound passes already in motion (not a new board),
and leaves other stops/services, original test mode, car movement,
collision/sweeps, renderer and payment unchanged. No south gate is
added, nor is the separate west visual patch `b1b6537` needed.

`node --test tools/r134-xinglin-tram-eastbound-gate.test.mjs`.
Native Node actual catalogue and site shape/predicate source replay
passed 1/1: proves the sole registered north point, east plan and
boarding blocked, west plan/boarding retained, other origin and line
not caught, former unenforced mode unchanged. No production host,
account, ticket, rider, clock change or deployment.
