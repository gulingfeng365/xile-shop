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

## Portrait margin and failure thresholds (math only; still HOLD)

Use the same measured 320×568 geometry above. Let (s) multiply actual
CSS font metrics and line heights (not an assumption about how a given Android
browser implements its system font setting). The full warning has 21 Chinese
characters/punctuation. Under full-width advance (12s) and a 278px warning
column, its nominal one-line limit is (278/(21×12) = 1.10317), before
the button labels or the unwrapped text would consume all vertical space.
The model keeps the original label strings, card padding, and game actions.

| Change alone, unless noted | Full-warning model | Card bottom / available margin |
| --- | --- | --- |
| Baseline | 1 line | 553.40px / +14.60px |
| 110% actual CSS text metrics | 1 line; longest button still 2 | 561.44px / +6.56px |
| 111% actual CSS text metrics | 2 lines; longest button still 2 | 581.56px / −13.56px |
| 115% actual CSS text metrics | 2 lines | 585.47px / −17.47px |
| 15px bottom safe-area loss, or equivalent net top/bottom loss | 1 line | 553.40px / −0.40px |
| 110% text plus 7px bottom loss | 1 line | 561.44px / −0.44px |
| 17px shorter visible viewport, with the layout unchanged | 1 line | 553.40px / −2.40px |
| 27px less available **card width** | 2 lines (251px for a nominal 252px warning) | 570.80px / −2.80px |

This is a conservative dimensional model rather than browser text measurement;
CJK font advance, punctuation rules, visible viewport position, and true safe-area
geometry must be measured. Top safe area is a loss only if content actually
starts that much lower; do not count both padding and reduced viewport twice.

If only the visual viewport shrinks when a soft keyboard opens, CSS portrait may
still match without enough visible height. If the layout viewport also shrinks to
height ≤320 at width 320, the portrait branch no longer matches. A system keyboard
behind another modal does not require background tapability; after dismissal,
record the settled visual viewport `height/offsetTop`, layout dimensions, both
safe area offsets, card/map rects and all four hit targets. 568×320 landscape never
matches this draft, and its original path is not re-accepted here. The four safety
options, warning text and canvas placement are not weakened to chase this bound.
