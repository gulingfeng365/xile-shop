# R136 Metro 2: rotate the actual cabin, not its preview

The non-modal passenger card's existing `车辆视角` button rotated a showroom
preview and did not change the player's actual cabin map. Only confirmed
physical Metro 2 rides (the original two-station verified runtime) now use
that same button to cycle the real cabin's local flat rotation. The ride,
scope, destination, local coordinates and physical collisions are unchanged.
Tram/legacy previews, train camera controls, keyboard shortcuts and the
existing ticket/arrival guards are not extended here.

```
CITY_NATIONAL=1 node --test tools/r136-metro2-cabin-view-button.test.mjs
```

Native Node invokes real boarded cabin initialization and the original
non-modal button location using display doubles. Both directions are taken
from the current Metro 2 sampler; the existing destination sign rotates
across the rider and still inverts to the same map point. No actual browser
or official ride/checkout was performed.
