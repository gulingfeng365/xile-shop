# R136: K102 transparent aisle hit area

In the original ordinary K102 carriage (喜乐西站 ↔ 松泽湖站), the central
aisle at (420,305) is walkable. An invisible unrelated service rectangle
(379,300,80,10) captured that map tap and sent the player to (420,402)
instead. Keep the existing service anchor at (420,402) and constrain
only this K102 rectangle to that anchor. The original key/action and
walking/collision policy are unchanged; no G102, route, fee, asset,
seat, door, booking, or role state changes.

`CITY_NATIONAL=1 node --test tools/r136-k102-clear-aisle-click.test.mjs`

Baseline fails at the forward tap (sends it to 402); patched original
board/click seam passes on both real directions, with the actual aisle
blocker and old service target/interaction. G102's area remains independent.
Both old application anchors were also matched once in the active exact
R136 asset, read only. No real browser, session, ride, or deployment.

Future acceptance: use an already lawfully in-progress K102 role. From the
existing aisle tap the visible open floor a little ahead of the service
footpoint; confirm the original move goes there, not back to the center.
The existing interaction still works at the original service footpoint.