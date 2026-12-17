# 银杏 1 路：隔离交叉口预约回放

- Shield only actual traversed turning hulls, not an invented adjacent lane. The four signal sites use painted stop-line coordinates on the real map and an 8-map-unit sampled corner allowance.
- The **private Node harness** makes this one bus request from outside the occupied region, lets traffic already inside clear, and admits only against the existing ingress signal when the swept area is empty. Other actors are not moved or despawned by the slot. Stop, then verify the actual bumper enters on green. An existing entrant may clear the same junction after the signal changes. Release occurs only after its geometric tail has left, and a second actor cannot take the same slot.
- No writer, router, public binding, tick authority, published clock change, or player-position feed is bundled. The app does not invoke the optional spawn gate in this patch.

Reproduce using right-door geometry `0d6871b6c58bb917a50d09cef7b5195c279d64f5` and private sweep guard `cfd7e411adcaeaf6c52c81882308dd1bea1b9b47` (or the compatible guard in its isolated branch):

```sh
CITY_NATIONAL=1 node --test tools/city2d-junction-slot.test.mjs
CITY_NATIONAL=1 node tools/replay-silver-junction-slots.mjs RIGHT_DOOR_WORKTREE GUARD_WORKTREE
```

Observed 3,451 60ms samples; 54,740 ordinary-vehicle samples; 0 hull contacts, 0 new vehicles in an admitted slot, 0 unexplained disappearances of actors still in view with a continuing nominal sample. Two actual cycles (both travel directions) completed at real sample time 207s. Longest stationary hold 6.9s. Actual berths: 银杏路 → 大学路 (28.260s) → 银杏路 (107.040s) → 大学路 (130.080s) → 银杏路 (207.000s). 8 requests, green grants, green bumper crossings, and tail-clear releases. Early-green reservation did not override red at the approach: 56.520s and 82.200s were denied until green. For the first node, 42.240s arrived outside, 47.520s granted, 48.360s bumper crossed, 51.780s tail released. These phases measure the isolated replay, not production telemetry or a promise of its timetable.

## Publication boundary

The same map, signal evaluator, simulation motion, solver and phase were exercised, but current client ambient actors indicate local presentation only. The private tool's list does not represent another user's driving, walking or current occupancy. Production needs a single complete, level-aware occupancy frame with actor/certified physical transforms, sequence, epoch, route and signal revision, approach and exit coverage, and explicit age/missing checks. An isolated/empty list is not authority. The same executor must advance the actual accepted vehicle cursor and atomically guard one junction per phase with expiry/cancellation, account-independent observation and actual egress confirmation. Viewers would read the same result. Public signals can support a read-only signal/waiting notice now, not a movement permit or an assertion that the road is clear.
