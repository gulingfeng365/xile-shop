# G102 cabin row-end controls — integrated R134 candidate

The same two current rail HUD buttons switch behavior only inside the
authenticated G102 passenger room: “看第 1 排端” and “看第 8 排端”.
Home/End apply the same commands only while the current canvas or rail HUD
has focus. The station model renders row 1 at local y=105 and row 8 at
y=477; the original orbit projection places them on opposite sides
under 0°/180°. They are not called the actual locomotive or tail: the
playable coach has no binding of the local row axis to the dynamic
train heading. Original exterior head/car/tail controls remain in place
with their original focus and physical follow path.

Only local cabin yaw is changed. The original passage instance, feet,
running heading, line, timetable, journey/server fields, tickets,
permissions and zero-fee boarding path are not changed. Text inputs,
non-rail focus, modal and window view, and exterior mode do not consume
the new keys. The same HUD buttons are reused rather than adding more
controls to the mobile card.

`node --test tools/r134-g102-cabin-ends.test.mjs tools/r134-g102-cabin-ends-ui.test.mjs`.
The two new UI groups ran against the actual R134 `boardPassenger`,
rail HUD, native EventTarget handler, and orbit excerpts in a minimal
DOM-interface fixture, not a browser. They verify opposite physical
row sides and both actual room directions, all four contextual button
behaviors, key success and exclusions, and unchanged room/position/
exterior focus/heading/painter during cabin switching. The original
deployed R134 package main cabin function, transit HUD entry, and row
geometry source slices match the R134 Git baseline. No production
release, role action, tickets or accounts used. Browser and touch/visual
layout remain unverified; no browser engine was available and the
standalone offline data URL was rejected by the browser.
