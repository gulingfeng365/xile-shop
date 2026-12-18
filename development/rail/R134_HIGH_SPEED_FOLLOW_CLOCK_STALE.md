# R134 high-speed rail exterior-follow clock interruption

An already-followed high-speed train keeps its last accepted drawing while
its motion clock is temporarily unavailable. When a fresh read still
identifies the exact same active ride, the existing summary badge says
“位置待同步” instead of silently implying the frozen frame is live. A
usable clock restores the original summary immediately. There is no new
pose, movement, clock, camera command, time multiplier, ticket or arrival
logic. Another trip, the cabin/windows, a matching arrival receipt, or
the G102 first frame do not qualify. The initial-location patch e0f43f8
and the separate main-map `city2d.js` vitals update are not included.

Only `site/city2d-transit.js` has a product diff: the existing journey
summary and the transport-private animation callback. The same source
seams were executed in a V8 minimal-DOM fixture; the added Node test
`node --test tools/r134-high-speed-follow-clock-stale.test.mjs` is
runnable, but native process was unavailable on the disconnected
preflight computer. Not browser-accepted or deployed.
