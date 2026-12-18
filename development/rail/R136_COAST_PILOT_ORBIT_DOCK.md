# R136 Xiaogang pilot: map orbit and the original dock admission

The genuine two-port coast pilot stays conditional and free. This is not
nationwide service. After a passenger reaches the physical boarding
radius, the old prompt could still say to walk to the end while the button
was disabled by a stale rendered berth or by another existing gate.
The new status distinguishes absent motion, the land-side walk, waiting
at the actual pier, and a button that is truly available. It does not
open the gate, move the passenger, change scope/permissions or add any
fare, docking, seat, or terminal function. The already-existing map orbit
remains the way to turn the camera, no camera entitlement or equipment is
introduced.

```sh
CITY_NATIONAL=1 node --test tools/r136-coast-ferry-orbit-and-dock-feedback.test.mjs
```

Native Node built the original national ferry geometry and sampled its
real model. The fixture invoked existing board gate / map right and north
controls / arrival logic; yaw changed without the original ride/position
changing, and the model's legitimate original arrival alone dropped at
its actual destination pier. Real browser gestures and official ride not
tested.
