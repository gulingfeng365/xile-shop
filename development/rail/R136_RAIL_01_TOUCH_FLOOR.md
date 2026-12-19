# R136: open the existing 01 high-speed gate from its walkable touch fringe

In either public G101 terminal hall (喜乐西站 / 云埠东站), the mapped high-speed
gate is at (420,220) with a 29-unit interaction radius. At (420,247), E
already opens the station's existing panel. But a canvas tap at the player's
feet used the generic <24 pixel pick and missed the original overhead-sign
area, converting a natural tap into an ordinary walk click.

Only when already standing in the same first-floor high-speed gate, while
stationary, let a tap on its physically walkable interaction fringe reuse
the existing E action. There is no additional hit when out of position or in
motion, no repaint or expansion of the station sign, and no change to the 02
gate, metro stations, airports, original hall/vehicle checks, ticket actions,
or money. This opens the existing panel; it never picks a train or boards.

`CITY_NATIONAL=1 node --test tools/r136-rail-01-touch-floor.test.mjs`

Original entry/room, floor collision, touch picker and gate action
source were exercised with a DOM/dispatch double. The actual two G101
terminals, just outside, motion, an actual 02 hall gate and airport are
covered. This is not a physical touchscreen or website test.

For eventual authorized UI acceptance: naturally enter the existing 01
rail hall, stand just south of the 01 action center within its original E
reach, then tap the floor by the character. It should open 本站乘车 just as
E does. Close the panel without selecting/boarding a ride; no ticket required.
