# R134 G102 interior look direction — independent WIP

R134 G102 alone has a local cabin yaw. Current HUD “看车头/看车尾”
controls call `cameraControl.follow`, which deliberately sets the view
outside before changing the exterior focus car. The interior has a
longitudinal axis with real rows 1–8; no mapping between this room's
local orientation and the vehicle's actual locomotive/head is defined.
Do not label ends with unsupported engineering direction. Retain train
physics and existing exterior head/tail controls exactly as they are.

The guarded pure helper gives two local ends (朝 1 排 / 朝 8 排) and Home/End
key matching, for both legal G102 room directions only. No inputs or
outputs affect `route`, `track`, physical coordinates, boarding rights,
clock, fares, seats, receipts, or journey state. Like existing G102
left/right turning it is presentation only.

Prospective hookup: in `boardPassenger` within the existing G102
`world63OwnerPlay` branch, offer a separate callback alongside
`leave.turnCabin` to set local `cabinYaw` to the helper result. Pass the
current `leg`, actual `roomKey()`, exact `canvas.dataset.cabin` presence,
`windowSide` and blocked if `passage!==leave||!trainRide||paused()`.
On null, do nothing; otherwise update only cabinYaw/lastPaint.
Surface two short buttons only in the playable cabin; do not call
`railCameraControls.follow`. Handle Home/End only when focus is within
the current ride UI and a command succeeds; do not override text fields,
modifiers, windows, or the exterior view. Scope excludes G101/K102 and
all other vehicles; don't infer direction from route heading.

Node test: `node --test tools/r134-g102-cabin-ends.test.mjs`, 3/3 on
the R134 source module excerpts in Node with original room identity.
No shared frontend files or release manifest changed; not connected
to the real HUD, published, or browser-tested.
