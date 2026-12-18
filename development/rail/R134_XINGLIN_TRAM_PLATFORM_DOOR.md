# Xinglin T1 westbound platform-facing door

At the R134 Xinglin Academy through-stop (杏林书院, sole registered
`tram-241552488` footpoint (7899922,8349061)) the passenger point is north
of both tracks. The westbound track is at local y=310 and the train
faces angle π, so the known north platform is the vehicle's right,
local +y side. Previously both rendered sides slid open on arrival.
The product hunk suppresses the far-side door animation only for the
visually docked westbound ordinary tram with this existing north
platform geometry. The car body, decorative doors, tracks, collision,
capacity, passengers, entry/boarding logic, time and prices do not
move. Other callers of tramSet and all bus/coach modes are unchanged.

Remaining independent error: the eastbound rail is at local y=410;
its right side faces south and no real south platform is registered.
Current `canBoardTransitLeg → arrivedAtTransitPlatform` takes only
origin/type; north platform footpoint returns true for east and west
legs. This negative is proven at the actual same T1 middle station,
with endpoints 杏林广场 / 梧桐园. This patch deliberately does not
add an unsurveyed south platform, hide legal actions, or claim the
eastbound mismatch and actual boarding are fixed.

`node --test tools/r134-xinglin-tram-platform-door.test.mjs`. Native
Node source replay with real line definitions, the street actor door
selection and tramSet renderer on both views passed one test covering
all three sections, both viewed sides, comparison with ungated old
door animation and current positive admission in both directions.
No browser, account, revenue, paid operation or deployment.
