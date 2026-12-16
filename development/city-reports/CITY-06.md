# CITY-06 construction lifecycle review

Baseline: `dc73b569` (six-team takeover snapshot). Scope reviewed: demolition, reserved-lot work, building, occupancy/address migration, and local road closure/reroute. This report is a design and code review; no production or geography data was changed.

## Evidence reviewed

- `development/society/works.mjs` and `site/city2d-works.js`
- `site/city2d-development.js` for the separate vacant/derelict parcel lifecycle
- `development/society/worker.mjs` and the candidate `Receipt`, `Place`, and `Journey` contracts
- `tools/national-works.test.mjs`
- `tools/city2d-works-lifecycle.test.mjs`

The requested baseline command passed on this branch:

```sh
CITY_NATIONAL=1 node --test tools/national-works.test.mjs tools/national-schools.test.mjs tools/city2d-facades.test.mjs
```

Result: 13 tests passed, 0 failed, 0 skipped. `national-works` currently checks one funded request, city-role dispatch, a paired closure/restoration, and demolition/rebuild at a plot address. It does not check SHARK authorization, SHARK settlement receipts, a work rollback, separate-request races through the database worker, occupied-place migration, right-of-way connectivity, or route resumption.

The scoped lifecycle test also passes:

```sh
CITY_NATIONAL=1 node --test tools/city2d-works-lifecycle.test.mjs
```

Result: 2 tests passed, 0 failed, 0 skipped. It verifies reserved frontage exclusion and that closing then restoring a paired local road segment suppresses and resumes the same vertical traffic route while leaving horizontal traffic unchanged.

## Current behavior and gaps

- `worksOrder` reconstructs a map and checks the requested block, lot use, revision and local contractor. The browser sends intent and a revision; server map state, rather than client cost or lot classification, is used for those checks.
- A requester with a qualifying local sector-0 company can dispatch immediately. Otherwise, `settleWorks` auto-dispatches a request after five game minutes as a local window staffer. Neither path consumes a SHARK decision or a SHARK construction authorization.
- Application immediately decrements contractor stock, credits the contractor cash, and returns the cost as a debit. There is no escrow, cancellation/refund transition, or compensating settlement. The existing Society worker does make command execution idempotent: the same command request is replayed from its receipt, while state and receipt writes share a CAS batch. Work-level completion itself has no Receipt boundary.
- `reserved` in `site/city2d-works.js` prevents work in fixed frontage blocks. `site/city2d-development.js` models reserved vacant/derelict parcels separately, but the works flow has no reserved-lot request or hold state.
- Lot jobs identify a door by `plotId`; rendering only overlays the job when that plot id still matches. This keeps the visible address for the test's demolition/rebuild, but there is no `buildingId` history, occupant/lease migration record, or door alias for a changed address.
- Road jobs are represented as two linked `network.closed` values in `workLayer`. Existing road tests confirm lane state before and after the work, but `canLink` does not prove that emergency, pedestrian, household, or freight access has a detour. The road jobs do not update persisted Journey records or show that an interrupted journey resumes on the restored network.

## Proposed authorization, settlement, and lifecycle contract

Keep the client request as an intent only. Derive the lot/edge, scope, plan price, builder, revision, and due time from the server's world and plan data. Ignore or reject client-supplied `authority`, `Receipt`, price, builder, phase, and before-state. A local employment role can request review but cannot authorize work or dispatch it.

For each work event, persist a unique server-side `eventId`/`requestId`, world revision, source `Place` revision, location key, operation, phase, and immutable prior-state snapshot. SHARK supplies a scoped authorization for the work request and the exact jurisdiction, operation, place revision, amount, currency, and validity period. SHARK's successful `Receipt` is the only authority to reserve, capture, settle, or reverse money. A receipt must match the work request, payer, payee, amount, currency, and successful status; no matching receipt means no dispatch or financial settlement. Never trust a receipt-shaped object in the client command.

Use an append-only state machine, with concrete labels chosen by the integration owner, equivalent to:

```text
requested → authorized → reserved → building → done
                  ↘ cancelled / paused / rollbackPending
```

Each transition checks an expected state and version. Same `eventId` returns its original result; distinct requests for the same active lot or edge race through the world CAS and only one can win. Rejections leave bank balances, contractor stock, occupancy, and prior `Place` state unchanged. Expiry or cancellation releases the reservation through a matching SHARK reversal receipt; a completed settlement is never deleted or rewritten.

Before demolition, verify occupancy and rights at the server boundary. If occupied, require an authorized migration plan that names the old and destination `buildingId`/door and moves occupancy once. Retain the old address as a historical alias/tombstone, issue a new `Place` revision, and keep historical journeys and references resolvable. Apply the Place transition, occupant mapping, work state, and relevant receipt atomically. Rollback may restore the prior snapshot only when the live Place revision still matches the revision created by this work; otherwise pause and require a fresh authorized resolution so a rollback cannot overwrite newer work.

Treat right-of-way as a server-checked property of a road-edge job. Before closing an edge, verify that a continuous public path remains for pedestrians and emergency access, and that any affected doors/stops have a reachable detour; reject or stage a temporary bypass when they do not. Keep closure records for both endpoints in one atomic update. During work, route new journeys over the verified detour and preserve enough route progress to resume interrupted journeys. At completion or authorized rollback, publish a new route revision and resume only against a connected path. Never edit formal geography or reinterpret a `Journey` as client-authoritative evidence.

## Independent test seam and pending coverage

I sent the integration owner these assumptions before creating the new test: use `processWorld`/`act` through isolated Society state, stable command request IDs for replay, different IDs for same-lot races, the current national-works coordinates, existing renderer address keys for compatibility, and `workLayer` plus street access/traffic helpers for closure and route restoration. The current signature-independent test covers the reserved-frontage and route-resumption checks. Once the new authorization/rollback seam is confirmed, add focused acceptance cases for:

1. Replaying a successful application or settlement returns the original result and cannot debit/fund or consume stock twice.
2. Two distinct request IDs for one lot/edge cannot both reserve funds, alter state, or consume material; the losing request has no side effects.
3. Forged client authority, amount, builder, receipt, or stale place revision cannot authorize/settle; no due-time tick can auto-authorize.
4. Cancellation before work and rollback after an authorized stage restore state and funds through a distinct compensating Receipt, without erasing history.
5. Demolition/rebuild preserves the old address as history, migrates an occupant once to an authorized destination, and resolves through cached and newly expanded clients.
6. A road closure keeps required public access reachable via a checked detour, and routes resume after release/rollback with stable journey identity.

The authorization/rollback API is still owned by the integration agent; those cases are not encoded yet because the baseline API has no such interface.

## Compatibility and rollback

Keep the current `s.works` records readable. Missing new authorization/Receipt fields mean that a record is legacy state and cannot be treated as newly authorized; do not retroactively charge or fabricate a receipt. Preserve the current stable plot/door key as the historic address mapping while introducing optional `buildingId`, Place revision, and event fields. Add optional data fields first; avoid rewriting saved identities, geography, journey history, or existing bank receipts. If the new lifecycle is rejected, revert only the CITY-06 code/test commit; stored append-only events should remain readable and be replayed by the prior renderer as read-only history.

## Blockers and unverified items

- The current worker has a command receipt and CAS transaction boundary, but no exposed SHARK construction authorization object or distinct work settlement/refund Receipt API.
- Current construction records do not carry occupancy or interior-room ownership. PR19's room mapping must be coordinated before claiming occupant migration is end-to-end.
- Current access checks are local geometry checks, not full connectivity or property/right-of-way checks.
- Baseline tests are isolated development tests only; they do not prove a production SHARK binding, formal bank settlement, or live-world delivery.
