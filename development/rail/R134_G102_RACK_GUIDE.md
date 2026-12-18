# G102 cabin: view the existing luggage-rack locations

A single optional action appears from the centre aisle near the existing
first-row vestibule: 查看行李架位置. Opening it explains where both drawn
racks are. It does not claim availability, create bags, track assets, book a
seat, or write to any service. The rack and seat geometry is unchanged,
and the station/gate, camera actions and arrival logic are unchanged.

Only current matching G102 with a live motion sample can show it.
Leave the front aisle, switch outside or to a window, lose current journey
identity or reach the arrival deadline and the action hides and clears its
read-only text. K102 and other trains do not get this interaction.

`node --test tools/r134-g102-rack-guide.test.mjs` exercises the new
local geometry, actual transit control construction and real draw handler
prefix with a minimal DOM fixture: nearby present / far or other route
absent, informational text without inventory claims, same-ride guard,
window/finishing/deadline negative checks. This is not a browser test.

Production QA, when explicitly allowed to ride: use an ordinary rail QA
role in 喜乐西站 or 松泽湖站, use the existing 01 高铁检票口 for the
existing zero-fee G102 service (not a ticket purchase), wait for a real
authorized ride, switch into the cabin, walk safely toward the first-row
centre aisle and use the existing 行程 → 选项 panel. The read-only control
should appear there and hide when returning to the farther aisle, looking
outside, or arriving. Do not issue test items or move a production role by
script. Not run on the official site or deployed.
