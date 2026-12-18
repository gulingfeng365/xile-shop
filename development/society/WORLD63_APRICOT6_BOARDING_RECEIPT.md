# #29 / #32: Apricot-6 first boarding receipt
R134 source base: `212489ea6de8b7d9361965fc79e8dfb952b6ee62`. This is a server-only development unit with isolated SQLite DDL; it does not touch the active Worker, player data, front end, or money. No public HTTP routes, D1 migration or deployment.

## What is reusable
The schedule/door and platform walk geometry are the existing R134 compiled 杏花北苑 6 路 map, and the boarding stamp is the existing pure helper. Timetable phase is the server's `motionMs`, never `worldMs/50`; the receipt preserves both normalized values and the clock protocol/revision, along with UID/CID/life generation and the current world-init receipt. No compatibility fallback at an alternate clock rate. `83570eb`'s old world/50 lease codec is explicitly **not** wired; it would need a dual-phase recovery migration and equally authoritative destination placement. The companion refresh module only reads an independently accepted original seat. It does not perform displacement or delivery.

The proof table's single authoritative foot cursor must be the newest server-committed result. A real movement owner must update/retire this cursor when the actor moves, changes mode/life, leaves or disconnects. It cannot be a projection from `/presence`, local storage, or any submitted coordinates. A real server motion owner must also supply the dynamic platform frame for the same world/topology/stop/cycle/clock revision/phase. Actual player positions and live platform blockers are not exposed by R134 as acceptable trusted inputs. Tests seed a protected cursor and same-sample platform frame in isolated SQLite; they do not assert those producers exist in production.

## Activation prerequisites (not done)
- Authorized official identity and world clock, no browsing/session proof substitution. Bind trusted motion-owner handles and approved zero-fare route configuration; default off. Charged routes are refused rather than waiving the fare. Reconcile ticket debit and movement atomically before attempting a paid rollout.
- The owner should only invoke the issuer on an actual boarding attempt after stepping to the audited right curb. Keep the opaque proof bounded to that actor and active attempt. A positive result is one durable boarding event, not a ticket substitute for other modes. Consumption and destination placement must be separately coordinated with the same motion owner.
- Inspect whether completed legacy modes leave historical markers; current strict predicate declines uncertain travel state. Independently prove read/reload, after-hours/dwell, fresh authoritative motion and service changes, and website acceptance before enabling. No QA-only fake receipts on a formal account.

Run only the isolated test:
```sh
CITY_NATIONAL=1 node --test development/society/world63-apricot6-boarding-receipt.test.mjs
```
It imports real map source; credentials, remote D1 and production accounts are not used.

## Optional refresh reader (still off)
`apricot6SeatReadEntry` offers a read-only GET handler for approved wiring; the default is closed and there is no mount. It uses the existing session actor and trusted dual-phase clock and matches the receipt to a separate unrevoked, service-bound original seat from the movement owner. Issuing a boarding receipt alone never implies that seat. No receipt identifiers are returned. Same-generation CID replacement, age/epoch changes, missing/legacy phase, ended service, changed topology, or revoked seat cannot yield a trip. The handler returns only same-bus pose and its seated/riding state; the arrived state deliberately returns no trip and no destination position. Nothing is written or charged by refresh.

The isolated seat table is only for verifying the read contract. Its real producer, revocation/arrival lifecycle and formal browser replacement of the old ephemeral map state are still absent. Closing the doors after departure does not revoke an already accepted ride; only validated motion and lifecycle do. Never populate the seat or foot tables from client presence, URLs, or a browser stamp.

Run the new isolated integration suite (old issuer suite not rerun here):
```sh
CITY_NATIONAL=1 node --test development/society/world63-apricot6-seat-read.test.mjs
```

## Durable original-seat writer (still off)
`activateApricot6Seat` is an internal, explicitly approved free-pilot operation. The movement owner must call it with the exact receipt just returned by its own verified first-board routine, not an ID forwarded from a browser. New receipts also bind the original private foot revision. Old schema/receipts without that binding do not activate seats; this isolated check is not a schema migration of the official world.

An insert rechecks current role/life/world, cutoff, topology, receipt and original private cursor in one SQLite statement against the unique seat index. A replay returns only the existing, still-valid original assignment; neither revoked/arrived seats nor an unmaterialized seat after doors close can be recreated. No money or position is written. The writer does not retire old seats or consume arrival, nor does it equate the mere existence of a receipt to an active seat. R134 still has no live movement authority producer.

The proof cursor can legitimately advance between initial issuance and seat activation. In that case there is deliberately no resumable seat; the historical first receipt remains, and its scope/run uniqueness prevents creating a replacement in that run. For live availability, invoke the two stages under the movement owner's fenced boarding event (or refactor to one D1 batch lifecycle with proofs, issuance, and seat materialization); never relax the cursor comparison to hide this safe failure.

```sh
CITY_NATIONAL=1 node --test development/society/world63-apricot6-activate-seat.test.mjs
```

## Paired receipt and original seat (preferred future wire, still off)
The motion owner can use `completeApricot6Boarding` to eliminate the two-write gap described above. After the shared existing trusted-foot/right-door logic, one cursor/identity-fenced INSERT requests the seat inside the same SQLite write. A trigger creates only the matching seat, with an explicit cyclic deferred FK from the commit-tagged receipt requiring that seat at commit. In particular, checkable output is sent only after finishing an INSERT without RETURNING and then reading both records; SQLite can yield a RETURNING row before deferred FK validation. With required foreign-key enforcement enabled the missing-trigger case fails without either record. A failed seat insertion also rolls back the first receipt and can retry if the true current cursor still qualifies. The old split writer remains historical tooling, not a supported path for the real activation.

There is no first-trip version rewrite, fare/action or Player/Worker route. Nothing installs the isolation-only DDL. The trusted player movement and live door producers and authorized arrival/seat completion must precede any release, and an actual D1 build must verify foreign-key enforcement and trigger behavior before opening. The active seat derived here does not itself move a player or grant a destination.

```sh
CITY_NATIONAL=1 node --test development/society/world63-apricot6-atomic-boarding.test.mjs
```

## Destination right-door observation (still off)
`observeApricot6Exit` is an unmounted, read-only server helper. A receipt or arriving clock alone cannot produce exit state. It reuses the very same compiled physical interval and checks the original valid seat, runtime `motionMs`, exact bus/route/stops and actual dwelling. The first destination is in the boarded cycle; arrival back at the first stop is in the next numerical cycle, on the same original directional leg. A later bus with the same destination string is refused.

Current authoritative platform occupants must come from the same actor, world, topology, exact bus/cycle and clock sample. The emitted positive result is only a stop/door observation and contains no coordinates, seat token, movement permission, or destination receipt. Both the real right-side corridor and its landing are checked. An obstructed exit or the end of a door window never advances anyone. A future server movement transaction must freshly fence the active seat, official time/actual vehicle and authoritative landing before completing state. No arrival write, settlement or player movement is implemented in this change.

```sh
CITY_NATIONAL=1 node --test development/society/world63-apricot6-exit-gate.test.mjs
```
