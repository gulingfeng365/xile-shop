# R137 ordinary vehicle vs resident sample (#29)
Whole Worker cd920eb6…fad3 (deployed 27efe3b1). Exact R137 main script
collects original obstacles and local buses at 1871, invokes queue at 1875,
then runs resident fillScene at 1923 and only collects resident body input
at 2135 / remote pedestrian at 2208. Neither is in the ordinary vehicle
sweep obstacle input. This is not a contact-message issue.
The isolated real map uses actual resident routine, ordinary vehicle sample
and original queue solver. The clock pair is a synthetic test anchor, NOT
observed production play. It fixes first physically overlapping frame only.
Test: world437500, motion295741, tile241489994, same NPC and same vehicle
avoid overlap only when the existing solver is actually given that body.
An eventual production fix needs a shared monotonic sampled world-resident
body list produced before the queue, in the same physical layer/frame as
rendering. Do not just append previous-paint roadWalkers: current draw
clears them first, and a previous frame cannot prove all blockers now.
Bound by the active scene, not all 63 cities. Preserve bus geometry, board
paths, traffic rules and existing dynamic guards. No production changes.
