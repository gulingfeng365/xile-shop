# R134 Metro 2 exit is not the final destination

Reproduced against map modules read from the pinned active R134 package
(Worker SHA-256 `7192b3eebd1c511a7475a215294c252d2c6de50747202ef7362b888912536492`):
after the existing Yinxiang → City Hall Metro 2 ride, the City Hall
station exterior is `(7894120,8350068)` on nonzero tile `241573310`.
The separate real City Hall building door is `(7893670,8350040)`:
18.786 meters in a straight line, not a measured walk duration.
During automatic exit the existing `interact()` restores the street
pose and calls `refresh()` before the final walk connector starts.
The generic street fallback `target() = near()` made the route card say
“已到达” at the metro entrance while state was still `metro-exit`.

The narrowly scoped presentation says “出站接续中” indoors and
“继续前往目的地” at the exterior if that same automatic metro stage still
owns a final destination. Ordinary path and guide labels, manual /
other arrival states, actual door and receipt checks, and the independent
`last` 16-unit/sweep final test do not change. Only heading/card
presentation and initialization placement are changed; no action,
position, database, passage, ticket, payment, or wallet logic.

`node --test tools/r134-metro2-exit-final-label.test.mjs`:
old source fails with “已到达”; new source passes, distinguishes the two
real surveyed sites and triggers final completed status only when the
real target coordinate is supplied. For the actual preflight the
original exact map modules were loaded from the R134 package while
`refresh/target/updateAutoTrip` were executed over a local UI fixture.
This is not a live Metro2 ride, a traversal proof of the entire station
to building path, a screen test, or a deployment.
