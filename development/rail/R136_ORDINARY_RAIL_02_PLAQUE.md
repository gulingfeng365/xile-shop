# R136 ordinary-rail 02 plaque

The existing 02 board in the shared public rail hall says only "02 普铁",
unlike the explicitly directional upper 01 sign. Its marker-center is
(420,283) and the registered on-floor 02 gate is (420,305). The actual
ordinary-rail terminals are 喜乐西站 and 松泽湖站. Annotate the existing,
unchanged-size board with "02 普铁检票 ↓". It identifies a gate, not a ticket
sale or fee. Airports and non-K102 rail halls do not get this plaque.

No new DOM buttons, hit boxes, walk nodes, pricing, vehicle, or gate effects.
The exact R136 Worker was checked read-only for the original plaque and
registered gate; isolated replay of the renderer captured the four actual
hall labels. No browser interaction or official account was used.

`CITY_NATIONAL=1 node --test tools/r136-ordinary-rail-02-plaque.test.mjs`

Future website acceptance: in an existing public first-floor 喜乐西站 hall,
read the upper 01 and the existing green 02 plaque without activating any
gate. The latter should name ordinary rail and point toward its lower
walkable gate. Native display/phone readability is not claimed by the source
renderer replay.