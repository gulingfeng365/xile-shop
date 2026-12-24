# Isolated continuous writer-fenced foot pilot

This independent candidate does not modify the existing fast-step, shared
owner, gateway, map, lake, bus or production entry. It is not deployed.
Install `world63-isolated-continuous-walk.sql` **only** in the dedicated
single-role isolated simulation database, explicitly approved and provisioned
for the existing independent-clock fast-step receipt. It must not be run
against a formal player database. Requires existing `isolated_fast_step_receipts`
and its publish trigger, the isolated identity and immutable primary-writer
clock anchor.

## Integration contract

- Keep the existing `single-pilot-isolated-v1`,
  `independent-d1-wall-v1`, `latency-fenced-v1` gates.
- Add an explicit `WORLD63_ISOLATED_CONTINUOUS_WALK=bounded-writer-walk-v1`
  gate to the isolated owner. Default disabled. No ordinary D1 binding.
- Compose `continuousIsolatedWalkDispatch(owner)` as the outermost single
  dispatch over the already composed private isolated owner. Use its
  `fetch` and `alarm`, not a separate writer/object. This is the only
  supported mount: while an active/paused/awaiting-auth job exists,
  other mutation routes are closed. Same-route reads may wait behind
  the physical owner, never share its mutation lock. The existing owner
  remains responsible for all physical/clock/authentication admission.
- Internal destination is
  `https://isolated-motion.internal/api/world/world63/society/private-continuous-walk`.
  The guarded gateway must authenticate its ordinary QA session, forward
  only this explicit path with no query, require the same-origin content
  type and `X-Xile-Map-Mode: national-63` exactly as the other isolated
  motion routes. This module does not expose it externally.
- POST JSON **exactly**:
  `{"op":"walkStart","request":"<8-64 alphanumeric/underscore/hyphen nonce>","direction":"east","steps":16}`.
  Direction is one of north/east/south/west; steps integer 1..64. No
  coordinates/target coordinates/speed/sequence/time supplied by caller;
  a server-authoritative destination/route planner is a later separate
  task. Repeat the *same* request nonce with same authenticated parameters
  to read the same job, never launch a second. Same nonce with changed
  intent is refused.
- POST exact `{"op":"walkPause","jobId":"<server jobId>"}` freezes the
  task after an already-in-flight physical edge finishes. State paused
  holds the single walking reservation; no time extension. `walkResume`
  with the original effective authenticated session continues from the
  committed cursor only. `walkStop` terminates, cannot resume a stopped
  plan, and reports final cursor after waiting for the in-flight edge.
- GET returns recent job of the authenticated original session:
  `{ok,state,jobId,direction,requested,completed,seq,x,y,waits}`.
  States active, paused, awaiting-auth, completed, stopped, blocked,
  timeout, conflict, session-ended, unavailable. The public view contains
  neither credentials nor a full database record. `awaiting-auth` after
  a cold owner restart means *no movement* until the same valid original
  session explicitly resumes; the plan's original deadline remains.
  A different live session of the same role may not resume it.

## Authority and limits

A job is started from the actual authenticated stored foot cursor and
authoritative isolated writer clock, not presence or client state. No
ride/wait/vehicle/lake mutation is mixed into this walk. The worker
`waitUntil` holds the approved original auth envelope only in memory:
a backgrounded or disconnected browser does not have to send one HTTP
request per step. Every edge calls the original private `fastStep`,
which revalidates the same original effective session, map/traffic and
primary-writer sample inside the existing +100ms physical fence.

The extra isolated receipt guard enforces exact planned scope, previous
receipt/sequence/coordinates, direction (12-unit cardinal edge),
world version/epoch/topology/clock revision, at least 340 real writer
motion-ms since the last accepted edge and the fixed overall writer
deadline. Its atomic publish trigger commits the job cursor with the
actual physical cursor. No catch-up history, batched movement, or
manufactured past samples. A commit cannot land after the 25-second
writer deadline even if remote preflight took too long; at most 64
edges are admitted (fewer if the clock or real collisions limit
progress). Traffic or a late/raced sample may get at most six bounded
fresh retries, ≥450ms apart; static block, conflict, authentication
loss, explicit stop or deadline terminates. Job history cap 512, no
silent eviction or reissuing completed nonces.

Only the hash that already authenticates the session is stored in the
isolated job; the bearer cookie exists solely in the bounded in-memory
closure and is not recorded. On DO cold restart, there is deliberately
**no unattended autonomous continuation**. Reuse of a still-valid same
session via explicit authenticated resume is required; the combined
receipt means no replay if the process died after actual commit.
The original deadline counts elapsed real writer time while unavailable.
This is a test-candidate increment, not a production route or background
automation commitment, and no formal account/game time/asset is touched.

## Tests

Run `CITY_NATIONAL=1 node --test development/society/world63-isolated-continuous-walk.test.mjs`.
Real SQLite isolated bootstrap, real independent primary-writer wall clock,
ordinary actual initial placement and the existing fast-step physical
geometry. Tests cover a single authenticated request executing multiple
steps without any more client HTTP, pause/stop freeze and same-session
resume; duplicate nonce; expiry/in-flight deadline; actual close/reopen
after one committed edge and reauth; delayed 140ms physical write rejects
without manufacturing a frame; actual first seventeen legal edges from
the known birth footprint and known QA car-traffic conflict on edge
eighteen, no receipt while overlapped, later real sample succeeds.
The collision test times an actual writer sample by waiting only, never
rewrites time or coordinates. These are isolated real SQLite tests,
not an online browser acceptance. The current official pilot is not
switched or affected by this candidate.
