# G102 same-ride display restore after reload (isolated WIP)

The existing transit entry loads a verified ride through
`open.resumeRail`. The existing passenger initializer starts high-speed
rail in exterior follow, with G102's local cabin yaw set to zero. It does
not restore the prior displayed view or cabin yaw. This checkpoint joins
those display inputs only after the same authoritative ride was already
attached. It does not reattach a ride, resume a window or seat, remember
real walking position, change fares or override arrival eligibility.

The lens only stores the accessibility mode (inside/exterior) plus a
cardinal cabin angle in tab-local storage; exact current route direction,
room, current motion interval, world scope, role CID/generation, ride ID
and no matching arrival receipt are all independently required.
`visualReturnScope` is kept distinct from the authoritative world scope.
The site must supply a current snapshotted native CID and world on the
ride (and the authoritative world at the packet boundary). A current
legacy production journey without those fields intentionally gets no new
visual restore. Do not hook this up using account UID, inferred clocks,
a client-provided room/position, or a legacy receipt as a substitute.

```sh
node --test tools/r134-g102-ride-view-reload-http.test.mjs
```

The test fetches the same path twice over a real loopback socket and
rehydrates using the real frontend resume, cabin view and yaw function
bodies, plus a synthetic read-only journey packet/storage and simulated
reload classification. Same scope/CID redraws 180° only; wrong CID,
another scope, legacy unbound journey, known arrival and reached deadline
do not repaint. This is not browser navigation/focus evidence. The new
helper is not imported by shared production files and is not packaged.
