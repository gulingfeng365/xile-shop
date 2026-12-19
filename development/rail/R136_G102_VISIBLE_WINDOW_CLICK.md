# G102: use the window directly from its existing walkable side

At the two genuine G102 directions (喜乐西站 ↔ 松泽湖站), the existing
painted pane is outside the collision-safe footwell. Tapping the pane
formerly fell through to ordinary blocked-wall picking even when standing
beside the pane. Now the passenger can tap that exact painted pane from its
existing reachable stand location to use the same verified button action as
the HUD. It does not spawn, walk to a window, select a distant/different pane,
turn a vehicle, change a ride, or acquire a seat/ticket. Both entries still
use the opaque existing journey ID, trusted current same trip/same direction
and normal clock, and the original near-side view gate. The outside and
seat/aisle controls are unchanged.

`CITY_NATIONAL=1 node --test tools/r136-g102-visible-window-click.test.mjs`

The isolated test uses the actual G102 catalogue, original pane/stand floor
geometry and new real UI handler bodies with DOM/camera callbacks doubled.
Both directions and all 16 panes are covered. Wrong pane, origin, role
generation, trip, missing/stale clock, exterior, or an already-open window
do not enter; the existing HUD action still enters. No official account,
fare, ticket, ride, browser or deployment was used. A future official
验收 requires an already legally occupied G102 ride, then only walk to
one pane and use its old HUD action or tap the actual same pane.