# XL-RT-01 formal public NPC view contract (isolated candidate)

Related #1420, #29, #32. Source-only extension; no external endpoint, deployment,
database migration, production identity, new population, actual attendance, or
permission change. The previous daily `routine-feed.mjs` renders a schedule
from original functions, not an authoritative current physical NPC receipt.
Do not treat that data, the national model, or admissions as actual presence.

## Existing owners that must furnish this contract

The original `world63_formal_motion_heads` and matching immutable
`world63_formal_motion_receipts` remain the only movement record. The
`world63-formal-motion-encounter.mjs` functions
`readVerifiedFormalObserver`, `readNearbyFormalNpcPositions`, and
`readFormalScenePosition` are useful existing owner-side checks. The current
`world63-formal-motion-encounter-gateway.mjs` is explicitly a fixed-account
QA encounter gateway; do **not** use that route or its fixed target grant to
implement general public visibility. The head alone is not an arrival:
reject test, arrival-only and generated scene anchors, inferred positions,
client coordinates, schedules and stale or revoked identity. A generated
routine continuation must link the matching current original walk/hold
receipt, active formal member or exact approved compact actor's current
actual motion grant, and its current authoritative public room geometry.
A compact admission/initial model activity/qualification is not that grant.

The proposed interior owner explicitly remains isolated. The original
movement head is an exterior anchor while a linked internal extension
contains the local pose and room proof. Future public retail interior reads
require a non-test current actual public retail-owner proof for that same
venue/first floor and matching exterior hold/extension receipt with a
current verified room lease; never use the exterior coordinate as an
indoor position or publish it alongside the indoor position. No private
rooms, upper floors, other players, cabins, destinations or trajectories
are emitted. Until these original owners explicitly provide a non-test
public read capability and complete room coverage, this candidate is
disabled. No owner writes are included here.

## Private adapter (not a route)

`createFormalPublicNpcView({bounds,enabled,readViewer,readLocal,confirm,geometry,secret,now}, formalPublicNpcViewAuthority)`.
`view.read(connection,{mode:'current-public-v1'}, formalPublicNpcViewAuthority)`
is an internal server render-only call. `enabled` defaults false; the
capability is not a string/URL/client claim. Additional body keys fail.
Reuse #1420 validGrant/sameActor, original authenticated actor handle and
connection generation; the verified current viewer's UID/CID/generation,
exact room, map pin/topology, owner receipt and wall freshness must match.
No arbitrary viewport, actor ordinal, room ID, or query is accepted from
the caller. The read owner determines the current observation scope.

- `readViewer`: returns a fresh complete current non-test public owner
  frame: current trusted epoch/continuous world clock, map pin/topology,
  official identity/grant and original head+receipt, verified public
  street or retail-floor proof. Exact viewer handle/alias/owner/life
  binds to the original player subject, actual room/level and pose.
- `readLocal`: bounded current owner snapshot only (12 candidate rows,
  radius 1500 map units, not a whole-city scan), using existing motion
  scene index and current identity/room proof. Rows are exact original
  heads/last receipts plus active generation proof and current public
  room clearance. `complete:false` refuses the entire snapshot.
- `confirm`: independently reacquire the current viewer and verify
  exactly the selected row proof keys, matching snapshot revision and
  viewer receipt. Remove changed/expired/revoked actors, crossed room,
  invalid map or owner scope; do not echo the original list unchecked.
  No authorization snapshot cached between reads. Validate again before
  emit, keep original 2-second real freshness and bounded elapsed world
  time; no stale snapshot as current.
- `geometry`: existing exact public map/same-room authorization and
  walkable/visible point capability; no client-supplied callback. The
  current #1420 protocol bounds still apply; any larger rebuilt public
  room needs explicit original-owner geometry agreement, not a bypass.
- `secret`: internally provisioned server key material, never included in
  the response or supplied by the browser. A per-viewer-handle HMAC alias
  is stable only for that authorized viewer/character life and NPC
  generation. No actual CID, UID, ordinal, receipt, household or route
  is emitted. Response carries only current bounded x/y, visual alias,
  walking/stationary, explicit formal current-presence source and
  vehicle:false. No implied interaction, travel completion or duty,
  sale, payment, or writer permission.

## Validation

Run `CITY_NATIONAL=1 node --test development/realtime/test/formal-public-npcs.test.mjs`.
Exact #1420 source schemas and original region/map geometry; a small in-memory
SQLite fixture seeds original head/receipt columns (including knowingly
invalid rows for rejection). Fixture's public room/life evidence is
synthetic; no actual formal residents or authorized production activity
are created. The tests verify near public streets using original map,
current public retail local/exterior anchor separation, invalid inputs,
old/test/anchor/player/foreign generation, same receipt proof link,
source mismatch, revocation, cross-room and time expiry, same-connection
deduplication, per-viewer alias separation and zero SQLite writes by the
read adapter. It is not production HTTP, live QA, population, throughput
or official entry acceptance.
