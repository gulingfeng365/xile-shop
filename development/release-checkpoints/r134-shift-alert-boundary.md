# R134 narrow shift-reminder CSS boundary review (HOLD)

The CSS checkpoint `28719a9f4da03a5346368f67e253b49ad3570d99` is not release-ready. This review uses exact R134
`7192b3eebd1c511a7475a215294c252d2c6de50747202ef7362b888912536492`
and its compiled `/city2d.css`, `/open-world.html`, `/city2d.js`. There is no
browser/phone result. It does not change gameplay, safety buttons or a release.

| Case | Verified boundary / release check |
| --- | --- |
| 320×568 portrait, fine pointer | Candidate matches. Compare map-local and document rects before/after the outside pointerdown (the menu closes). Centre stays inside the same button; global `:active` may translate the painted button by 1px. Mouse activation fires once, rotation remains individually hittable, Tab still reaches the original button. |
| 320×568 portrait, coarse pointer **and available fullscreen** | Candidate matches, but the old fixture's hit assertion alone is insufficient. Actual fullscreen option makes the z5 `.world::after` backing grow from 94px to 138px, covering y56–194. With a 296px world it begins at x104, potentially painting over up to 46px of the moved z4 reminder (x8–150, y152+). The backing is hit-transparent. Capture a cropped screenshot or actual display observation of the entire reminder, and hit tests on both it and the fullscreen button. True styled fullscreen availability means button not hidden; do not assume all browsers expose it. |
| 568×320 landscape (including coarse pointer) | Does not match the candidate portrait width range. Baseline positions must remain byte/behaviour equivalent. The known generic offsite reminder/rotation overlap is not fixed in this mode; do not label it accepted. No bus/highway/safety panel actions are needed. |
| Android keyboard, width still 320 | Page viewport meta requests no explicit interactive-widget override. If only visualViewport is shortened and the layout viewport remains 320×568, candidate still matches; if layout height reaches ≤320, CSS orientation can switch and baseline position returns. Native modal Finder makes world inert while open, so do not require a hit through it. Record innerWidth/innerHeight, visualViewport width/height/offsetTop and actual orientation media while opening, closing, and after keyboard viewport settles; compare map-local coords, not document scroll drift. |
| High contrast and text enlargement | Forced-colors/background and accessibility text size are separate. Record both. Nominal candidate leaves only 2px between max-width reminder and the 132px fullscreen button; 132 is a minimum, not a maximum. At 320px there is 128px of text width after border/padding; three 19.5px lines plus current padding/border approach world y231, where the left stick begins (365−63−72=230). This is an upper-bound counterexample, not observed German/Chinese wrapping or Android scaling. Check no clipped text, both controls’ interior hits, no stick overlap, valid focus ring at normal and enlarged text. |

Run the existing `tools/render-world63-shift-alert-overlap.mjs` once in an authorized
offline browser for same-scene A/B. Record `getComputedStyle(world,'::after')`
(height, z-index, pointer-events), screenshots, shift/fullscreen/stick/rotation and
canvas rectangles and `elementFromPoint`, plus pointerType (real touch or clearly
labelled emulation) and click counter. A hit without visual visibility does not pass.
No production account action, shift mutation, edit to route geometry, or change to
the four highway stop controls is required. Do not promote the checkpoint pending
the visibility counterexample and the coarse-pointer slot measurements.
