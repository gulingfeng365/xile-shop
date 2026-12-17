# Formal railway continuation candidate

The existing `railLife` action already records a rider's accepted G-series high-speed railway journey. It does not sell tickets or debit a fare. K102 is a distinct ordinary-rail pilot; it is not called high-speed rail.

This candidate adds a per-request journey ID, the existing role generation, and physical departure/arrival anchors when the original live Worker accepts a new rail journey under the dual clock contract. Calendar dates remain in the audit model. A reload or second session reuses its own persisted active journey through the same authorized view, maps the confirmed physical phase onto the same train alignment, and uses the existing arrival transaction with that journey ID. Resume does not send a board command. Past the arrival threshold, a still-active journey is confirmed at its original destination; already-completed journeys remain historical and are not automatically replayed from history.

The G-series origin is checked against the same existing accepted station-room location and high-speed gate point as the map. The underlying room feed is still a visual presence report: there is no independent runtime train occupancy proof or paid seat inventory implied by this check. The active journey is a zero-cost game journey acknowledgement, not a paid ticket. No new storage table, server entry point, price, ledger posting, or production action is introduced here.

Old journeys without a dual-clock motion anchor remain readable in the existing records and are not guessed from the calendar, auto-recreated, or used to restart a train. This change does not backfill them. It does not synchronize general character movement or roll out persistent aircraft, trams or buses. An already completed record does not warrant teleporting a later login from an unrelated activity to its previous destination.

Isolated check (same official entry and a test SQLite database, using G102 and two independent sessions for one rider; no browser or production):

```sh
CITY_NATIONAL=1 node --test development/society/world63-rail-resume.test.mjs
```
