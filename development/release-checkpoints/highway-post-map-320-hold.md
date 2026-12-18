# Highway stop: below-map proof fixture only (HOLD)

Historical parent: `134c59cda4c1407d771a6b93b4dcf6baf82dd2f0`, the exact isolated fixture source the reviewer used,
not the current production CSS. Existing production and all four actions stay unchanged.

[Independent Chromium evidence](https://github.com/gulingfeng365/xile-shop/issues/32#issuecomment-7852207975):
at 320×568 coarse portrait the original floating draft kept the map at
`[7,59,306,365]` but its panel at `[15,259,290,101]` intersected the thumb
control at `[211,269,92,92]`. Three buttons partially clipped; the fourth
initially could not be hit. It failed with view tools both closed and open.

One alternative assessed here: for the actual four-action highway lane prompt
only, leave the ordinary map first and place the unmodified prompt in a following
normal-flow grid row. The heading and full warning span the width. Keep all existing
buttons in original DOM/keyboard order and arrange four equal columns at once.
No scroll inside the panel. No absolute overlay on navigation, joystick or canvas.
Board-only, exit-only, onboard, and immersive modes do not use the draft.

At the measured 320×568 viewport with no safe-area reduction, the model uses:
`map bottom=59+365=424`; next row starts at `433` (gap 9); inner width
`306−2×14=278`; each target `(278−3×4)/4=66.5` wide. At nominal font size,
the longest action wraps to two 18px lines plus 12px padding = 48px high.
Card bottom estimate: `433+2×10+27+17.4+2×4+48=553.4`, nominal 14.6px to viewport
bottom. Normal document scrolling remains available for other rows. These are
computed bounds; safe-area inset, platform/browser text metrics, viewport bars
and text enlargement can consume the remaining space. This is not a PASS.

Generate only an isolated page:
`node tools/render-world63-highway-card-dock.mjs > /path/to/isolation.html`.
Actual CSS, representative official DOM and production stopPanel() function are
from the authorized historical harness. Observe both view-tool states before
any document scrolling; ensure unchanged canvas, all four original labels
with at least 44×44 visible, no internal scroll, full warning shown, and no overlap
with stick, thumb, map tools or view controls. Confirm four native pointer taps
hit the correct buttons, sequential keyboard order/activation and a screenshot
before claiming browser PASS. Larger text/insets and Android require their own
checks. No real driving, game login, transactions, or safety action is needed.
Browser execution not done in this subagent turn.
