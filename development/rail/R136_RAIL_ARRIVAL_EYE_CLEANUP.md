# R136 arrival cleanup: the previous railway ride's first-person view

The old verified rail arrival cleared the exterior train tracking but
left a first-person view created in that carriage over the station map.
An outstanding fullscreen/view request also retained its admission token
after leaving the carriage. The current G102/K102-style rail passenger
closure now clears its own first-person state (including an in-flight view
request) only when it is actually removed. The original arrival receipt,
station selection, position or train control are not changed. Native
fullscreen owned by map presentation is not altered. No non-rail behavior
is changed.

```sh
CITY_NATIONAL=1 node --test tools/r136-rail-arrival-eye-cleanup.test.mjs
```

Node A/B runs the actual receipt, passenger leave and first-person cleanup
function bodies with a DOM/clock double, using both true K102 endpoints.
Wrong receipt retains the original trip/view; same receipt removes the
stale perspective without falling out of fullscreen or modifying coordinates.
Real Chromium fullscreen behavior and official rides are not claimed.
