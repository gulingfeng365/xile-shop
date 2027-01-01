# R1245 truthful generic street landmarks and original operating bus platforms

## Actual root cause, not a route extension

R1245 official test reported a visible generic street sign around
9341·11606 while actual surveyed scheduled stopping positions remained
hundreds of metres away. The actual packed host source shows:
- The block artwork draws a generic pole with **公交** unless
  `streetMarker` is true; it has no route/seat/stop authority.
  The existing host sets this flag only for an apricot local-marker
  exception. Other generic urban poles look like valid stops even though
  the official Finder explicitly excludes generic tile corners.
- Generic `dialogAt(stop*)` says a player is at a bus stop and can view
  its timetable/fare, regardless of the actual surveyed route point.
- Vehicle inspection matched either route or a repeatable name, then
  silently selected an unrelated nearest service if there was no match.
  Regular ambient traffic is not the actual scheduled `renderedBuses`.
  Only actual `localBuses` enter that map; NPC waiting is derived from
  named actual stops and is not proof that a nearby generic pole is a
  boarding platform.

The patch keeps generic artwork as a neutral road landmark, updates
its nearby action/HUD, and provides the existing official nearby-stop
Finder. If the current physical position really has an original verified
operating departure, the original `manualBusChoices` and
`openManualBusMenu` are used. The existing named surveyed plate rendering,
time/clock, route/seat/fare/door/identity checks, physical station geometry,
NPC schedules, and boarding owner remain unchanged. No stop is added or
renamed in the formal timetable.

An inspected vehicle now matches an exact original route ID rather than a
nonunique route name. An unrelated nearby service is explicitly identified
as such; the player can inspect the existing actual lines or navigate to
their actual point, but is never silently put in a waiting queue for a
different bus. Before acting, re-read the original service and valid
physical platform. The actual same-route waiting operation still uses
the unchanged owner and all its rights.

This candidate does not add direct hit-testing of the separately drawn
surveyed plate graphics, which may overlap buildings; it fixes the
misleading **generic** sign and direct operating-station selection without
changing the map's other input paths.

## Exact actual R1245 composition
| owner public asset | original SHA-256 | candidate SHA-256 | original module SHA | candidate module SHA |
| --- | --- | --- | --- | --- |
| city2d.js | ea4f54dd6b11afc9d87e6b861889d80e07e24849e17c1135bed5536cf17ebbd4 | dec17d5728ee8d6965c03b95834cfe7e320ee487475e8b6dcfba523d4b6734ad | f48e90d64d898927a56792f3eb9cbcddac342ec4261a5c84042b813e018cd655 | 4b98b4322df3a48fc7c433385b357339d7b76f3bdb039527b09c0e7d61ed069b |
| open-world.html | fc8a6999cf4678dfe5526925d3d189d4ae927c67f5d39f118dc1e04424e9d1f5 | 9062dc8e57d41806da8601134aed44d7cf8977f64f416021f0f0b13d19313df1 | b8c8801bcace89bee8c5ea1eb0d5f56861cd3e85edec88a35aefc9b9ce25b97f | 778a2f90fa00cbe834ff8411dc76dd4b9772026b1da0e8e74bc2c9b96a5dd6f6 |

The tool pins both actual owning modules, exact public asset SHA, canonical
base64 gzip, packed-text SHA and exact candidate whole-owner hash. It changes
only the modern host slot and official HTML host version edge, leaving every
other byte exact. A read-only actual official Cloudflare GET composed both
assets with Web CompressionStream and verified literal/source/module
inverses. Exact patched modern host SHA was independently asserted and
the full candidate ESM passed Node syntax checking. The source composer
itself also passed ESM syntax checking. This is not official gameplay and
no release is performed.

## Official QA
Use the original dedicated normal-role official entrance and the same
reported street coordinate/route. Verify (i) generic marker is a road
landmark, not an operating sign, (ii) its action shows the actual
nearby-stop Finder rather than a false platform/timetable, (iii) a true
surveyed platform still opens the current verified line menu and original
boarding, (iv) another ambient bus inspection does not wait a different
line; selecting the actual nearby departure remains a read-only choice and
normal walking navigation. Test same original route, waiting, boarding,
riding and alighting through the genuine owner with existing qualification
and fare checks. No alternative runtime, artificial stop, receipt, owner
or route is acceptable.

No production write, account/asset/permission change, deployment, game
execution or alternative runtime was performed.
