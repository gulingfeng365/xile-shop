# Original private bus owner: exact own seat projection and line 2 recovery

## Preserve and reuse existing implementation

R895 is deployment d030eecd-a003-4741-8615-51f6ce854a15 (100%), exact Worker main ce30158b3bce19bcc866a89768477d656b5b60ef62c8aa84a66627a29a96587b, 62 modules. Readonly code inspection found no active world63-bus-service, vehicle_frames, bus_motion, bus_board, bus_exit, seat_lease or ordinary passenger seat owner hooks in these modules; no production role, account or database rows read.

The repository already has the real private owner: #305/#333 source restored and integrated by #1261, original 6b2c6c4d1e4a9b4da59c431f73b3eecb455816d1470cf225857cdccf427b0d9a SQL; **do not implement another ledger or inventory**. Its world63-bus-inventory derives the 36-seat v-city from the current vehicle catalog and exact matching physical dimensions, reserves scheduledBusRiders for the same original route/vehicle/cycle, then uses external occupiedSeats and original atomic lease trigger. Missing coverage is rejected. However the capacity model is not evidence of currently unoccupied formal production seats. The server clock, complete authoritative external scene and actual durable regional/player movement are required.

#1522 actual canonical foot to seat → #1524 actual offline arrival-window recovery → #1535 original signed proposals and complete six-source committed scene requirement → #1597 original active-seat collision proof are the actual successor chain. Existing #330 paid owner must remain the one serial atomic fee service (not the free test adapter); no further payment model is introduced. #1616/#1618 interface candidates must use original transition/seat/receipt owner, not a new table or standalone transaction fixture on production.

## One-line source fix

Verified original private own-seat read in world63-bus-fleet.mjs already accepts held.lease_id, held.vehicle_id, held.cycle and exact origin/destination/current owner, but omitted held.seat_id from the returned object. Existing confirmed client supports seatId. Add **only** seatId:held.seat_id from the verified original private row to that returned object. It permits same owner readout of the exact already committed seat, does not allocate a seat, charge a fare, widen access, mount any route, alter SQL, or touch production. In-flight and awaiting-exit reuse the original row; after alighting the existing walking response contains no seat.

## Current assets + original actual isolated owner test

Original source owner Git blobs checked against integration: fleet a369432753251d3ec2f719662cbced9a128e8d77 before → 86be6a38d5096debcf2ab18feb3e555b84319399 after; inventory 7a1eda57b16b450a8977de00b8925c88edee4261; protected fixture 3c3b74fc0c730e62d58fdcab6a76c70479565372; original test 7bbb71cf049ee9d80ee3eb1d28d32bbd90d3ce78. The owner code was loaded from exact reference source; original private SQL hash unchanged.

Native Node v24.24.0 original isolated fixture selected real 杏花北苑2路 instead of line6. **Actual R895 map assets** were read only, matched SHA from manifest, 75 loaded (5 changed assets read from current Worker and other exact local bytes). The test executes original production-intended owner algorithm, original SQL triggers, original auth and role context, and actual map fleet/dwell/stop geometry, against a synthetic in-memory SQLite DB/session/clock/external seat and obstacle fixture. It is not a whole current packed Worker or official user ride.

- Before one-line fix: original line2 flow 1/1 passed, 27.27 sec.
- After one-line fix + same seat assertions: 1/1 passed, 40.52 sec. Actual two-frame open door, original 36-seat model with 34 synthetic external occupied seats and scheduled reservation, second actor full refused, original ride/seat/lease/vehicle/cycle/boarding receipt restored after owner and session re-creation, actual destination two frames, same original seat release once, repeat does not add row, second actor later next real cycle, no nonzero society_receipts delta. Explicit SQL seat_id equals private response seatId, replay and reopen retain exact seat, after walking it disappears. Zero-fare pilot only; paid #330 unchanged and not retested in this candidate.
- #1617 separately executed actual current static map: 杏花北苑2路 original surveyLine 20 outbound +20 inbound all compiled, while 大学路东2路 crosstown original independent strict ground verifier 38/44 clear and six without proof (1/14,15,17; -1/4,6,7). Do not route the latter through the independent Apricot owner or infer actual ride invalid from missing static proof. Both exact evidence sets retained. No new geometry or fake bus state.

Reproduce against exact original source with this patch and authentic R895 export:
```
R895_WORKER_MAIN=/path/to/exact-worker.js node development/release-envelopes/r895-original-seat-recovery/run-line2.mjs
```
or R895_ASSET_ROOTS with colon-separated directories of exact map assets, and R895_OWNER_ROOT for a compatible source checkout. Hash mismatches fail closed. The test uses existing source fixture and adds only line2/seat assertions; no duplicate test schema or production data.

## Remaining production gates

No formal code deployment, data writes, account access or new mount in this candidate. Current production owner runtime is absent. Actual six-source committed bus scene, precise authoritative position and clock, migration reviewed against current canonical schema, owner scheduler and actual observed arrival window, privacy scoped owner, lawful paid ticket/fare binding and dedicated website acceptance still required. Keep original protected isolated owner marker; do not convert it to a public permission. All source-only DDL remains dormant. Formal rollout remains subject to #29/#32 and scoped approval.
