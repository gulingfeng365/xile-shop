# R136: use an already painted waiting-hall seat

At the two existing K102/G102 public rail halls, the first seat of the east
row is already drawn (x469–508, y290–341), and can be approached without
crossing any collision box. Register only this seat and reuse the existing
seated avatar/stand behavior. Its normal map action and E key are available
at the seat's walkable southern front. Sitting does not move the feet,
change passenger or waiting/booking states, supply a ticket, credit effort,
or change assets. The physical rail gates and guide routes are untouched.

`CITY_NATIONAL=1 node --test tools/r136-rail-hall-waiting-seat.test.mjs`

The test calls the original station initialization and action handler with
local UI doubles and the original terminal renderer and floor blocker.
It covers both existing terminals, prompt eligibility, wrong fixture side,
approach reachability, stable feet, sit/stand/walk/role change, both original
rail gates and no airport seat. No browser/official world operation.

Acceptance on the official site: enter the existing 喜乐西站 rail hall with a
normal authorized test character, walk to the southern front of the first
seat in the east row, choose 坐下候车, verify the pose and stable feet, choose
从候车座起身 (or walk), verify the original gates remain separately labeled.
Do not click a gate to test this unrelated change.