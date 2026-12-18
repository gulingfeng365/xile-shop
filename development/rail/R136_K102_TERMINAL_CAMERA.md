# K102: truthful terminal action, ordinary train camera unchanged

K102's existing two-stop movement has only one confirmed terminal per direction.
The old next-stop action offered a cancellation even though, after the last
leg, the route always finishes once the original arrival is confirmed. This
single-leg ordinary K102 branch instead shows the actual terminal and that
alighting follows the existing arrival receipt. Other lines, actual route,
original train/cabin camera controls, onsite 02, and free trial are unchanged.

```sh
CITY_NATIONAL=1 node --test tools/r136-k102-terminal-camera.test.mjs
```

Native Node replays existing K102 corridor and original cabin/follow controller
in both directions, against an isolated same-journey mock receipt. The rig
runs the existing real track pose and same-leg arrival callback with DOM and
clock doubles. Changing views moves only the camera and does not call arrival;
a nonmatching end receipt leaves the passenger in the existing cabin. No
second boarding occurs. This is not official browser, a live ride, or payment.
