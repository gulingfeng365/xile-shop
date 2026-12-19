# Exact R136, two independent no-purchase local builds

Use the raw R136 worker.mjs (not the multipart wrapper, a repository build,
or the current active version if it has changed):
`7075b0c5a277cb1acec32c8ca2f78761deb3cb14b80d4e54270858327ac03e77`
(2,337,854 bytes, version 8439e1bd-5569-402d-ba68-7b512e1b800c). Pass
the authorized locally retained raw module to one scenario at a time.

```
CITY_NATIONAL=1 node tools/r136-rail-zero-fare-exact-worker.mjs r136-worker.mjs arrow /tmp/r136-arrow-local.mjs --probe
CITY_NATIONAL=1 node tools/r136-rail-zero-fare-exact-worker.mjs r136-worker.mjs seat /tmp/r136-seat-local.mjs --probe
```

Do not deploy these artifacts or place the production input/bundle into Git.
Each build verifies the exact worker and original assets, applies only the
known source changes, versions the HTML/map/one dependency chain and verifies
byte-exact reverse order. No combined scenario exists. The optional probe
boots the actual built Worker module in Node and calls only the two changed
JS GETs on 127.0.0.1; no account cookies, DB, world clock or write routes
are exposed. This is not a Workerd/browser or player acceptance test.

| Build | Exact result (Node 24.24) | Actual loopback read |
| --- | --- | --- |
| `arrow`, `54a3e68` | `40f32759917f4ea689ecb9403bde365a9ee4aa1e2daee0c2d956abbc58f4e86b`, 2,337,798 bytes | map + boulevard: HTTP 200, decompressed SHA matches |
| `seat`, `455a7f5` | `f1bb9d10b80a94f96bb3c2af842b65ef6aa059afe3539934b1468afd51032dc9`, 2,338,506 bytes | map + geometry: HTTP 200, decompressed SHA matches |

POST to the society path was refused by each loopback without reaching any
Worker route. Read-only build verification covered the original input bytes
and both complete module reversals. Neither browser, account nor production
operation was attempted.

## What a later authorized browser run must verify

- **Arrow:** start an ordinary test character already near the existing
  M entrance for 银杏路 or 喜乐市政厅; walk into the real hall and see the A
  exit placard point down toward the same physical exit, not the upper
  platform. Do not board, buy a ticket or wait for one.
- **Seat:** start an ordinary test character already in the ground hall at
  喜乐西站 or 松泽湖站. At the east row's aisle-end original seat
  `(488,360)`, press the actual 互动 action or E, verify seated pose with
  stable feet, then stand by pressing again or moving. No gate action,
  authorization, ticket, balance, new order or booking should occur.

The isolated HTTP fixture purposely cannot run these two player scenarios.
Use an existing separately authorized real isolated browser/account fixture
with no production bindings or pre-existing login and a lawful start location,
or leave them waiting. A source build from another release, synthetic canvas
or copied gesture evidence does not substitute.
