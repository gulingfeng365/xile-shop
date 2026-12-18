# Registered parking marker: role-generation presentation guard

Base `2439dd8549ea01a9bd70e825b6704b6e65620ddb` already verifies two
owner sessions, parking/departure, replay, and a new-generation storage
read returning unrecorded. This checkpoint does not change or repeat
those tests. The specific remaining failure was inside a still-open
map: first valid life/account scope had the private parking projection,
then a new valid scope's first snapshot omitted it while a registered
title was still visible. The map incorrectly classified that response as
an unmounted extension and called its legacy automatic depot marker.

Once seen in a matching live scope, the private scene extension is
latched for the current map instance. A missing response now means wait,
even after the scope changes. That latch stores no ID, old pose, or title.
Only matching current scope/title and a valid current recorded pose can
draw a parked car. A new map instance that never saw authoritative
parking retains the original fallback path. This is a fail-closed
presentation dependency: if the optional authority was intentionally
unmounted, reload to start a fresh page.

`node --test tools/registered-parking-generation-marker.test.mjs`:
baseline fails at the first post-generation missing field; candidate 1/1
passes. The test uses actual marker/projector/pose-validator source and a
synthetic surveyed bay, no game accounts, no database or two-session run.
It verifies explicit new unrecorded, matching new recorded coordinates,
stale old projection rejection even after new success, and initial
legacy compatibility. No storage, owner, payment, geographic or world
writes. The parking authority remains an isolated candidate. Not deployed.
