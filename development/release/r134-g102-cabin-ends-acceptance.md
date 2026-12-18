# R134 G102 cabin ends: exact package handoff, not deployed

Parent source: `d3e15d3d06c0d0f678fe13c11dbf16548ca186c2`.
Original R134 Worker SHA-256 `7192b3eebd1c511a7475a215294c252d2c6de50747202ef7362b888912536492`.
Dry-built candidate SHA-256 `b5327421245b375c07eedc7ac2ec0467d53d190aed39c5467b9a6fb8f96ece98`.
No artifact was written in the verified dry run and no production files
were uploaded. The script emits only checksums unless a caller explicitly
requests an output file.

```sh
python tools/pack-r134-g102-cabin-ends.py ORIGINAL_R134_WORKER.mjs \
 development/release/r134-g102-cabin-ends-hunks.json site/city2d-g102-cabin-ends.js
```

Changed assets only:
- `/city2d-g102-cabin-ends.js`: `a50d711f2f13cb8eca94d7513df16eaf8a6559e3240ef9f227971c3901d06205`
- `/city2d-transit.js`: `ef3de019b96e0aaaa1fa28c1e449f46efd20b28f914b409ebba7359242c9e70e`
- `/city2d.js`: `efa0f3d1d0ea427ba0e5764227be79e9d517c42f684d4aa06387e0f96df43d3d`

Prepared five exact anchored substitutions across the two existing
assets plus one new asset. Each preimage and anchor is checked. Reverse
patch of each asset and full Worker restores the exact original bytes;
all other packed assets and executable server code are untouched. Native
Node static parse passes for all three assets plus the assembled Worker.
Existing zero-fee board button and receipt endpoints, server timetable,
wallet, inventory and ticket behavior remained byte-identical.

## Official acceptance checklist (not yet run)

1. Confirm the active version is still the declared R134 base; if not,
   rebase and revalidate rather than replacing a newer package. A current
   ordinary authorized QA role must naturally already be aboard G102.
   If no authorized in-flight QA role is available, stop here; do not
   buy tickets, change balances, force a station, or fabricate a ride.
2. In the G102 carriage, open existing rail “选项”: the same two controls
   show “看第 1 排端”/“看第 8 排端”. Tap both; the view flips 180° within
   the same cabin. Verify row labels actually move to the opposite sides
   and the passenger position, active service/destination and HUD remain.
   These are row ends, not mapped locomotive direction.
3. With focus on the game canvas and then on a rail HUD control, Home/End
   should switch local row end. With focus in an input, generic page area,
   inside a modal or looking out the window, they should not switch it.
4. Choose “车外跟车”; verify the original head/car/tail labels and exterior
   focus action, and that Home/End do not alter outside view. Return to
   the same G102 cabin. No separate new navigation, checkout or ticket
   action should be launched. No actual purchase is necessary for this
   acceptance.
5. On mobile, verify the existing two controls replace labels instead
   of introducing extra buttons. Verify visual spacing and touch. If the
   source guard, browser state or physical role cannot be verified, keep
   the candidate pending. Roll back to the pinned old Worker on regression.

Browser/phone/official acceptance is pending. No change was deployed.
