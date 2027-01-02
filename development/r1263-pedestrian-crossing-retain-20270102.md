# V3: R1263 measured walking route — classify temporary vehicle yield vs persistent obstruction

Official R1263 QA6, city0, 西沙街 9406·11561, walking to the signed freight-yard public entrance, observed actual UI: 等车超时，步行已停止。车辆通过后请重新导航。 Manual continue was available; subsequent official page showed 等车辆通过后继续步行。 The same traffic timeout recurred. Rental and bank receipt were completed independently; no pickup or driving acceptance inferred. Do not blindly repeat an unchanged failed journey.

Independent V1 review identified a concrete source bug: original `waiting` also contains parked and unknown bodies, while `stepAroundParkedCar` can reject a detour (notably a rebuilt tile, very short target or previously failed trial). Extending every wait indefinitely could leave the player stuck on a lasting obstruction. V2 replaced that broad guard with a paired exact city/guide source change and was independently reviewed/merged as source #2834. V3 changes only the post-stride progress method call to optional chaining; if a mixed older guide is present the pre-existing bounded wait fallback remains safe and no progress-method exception occurs.

- Only actual per-body contacts identified by **the original** `pedestrianVehicleBlocked` sweep qualify. All blocking bodies must be known surface car/bus with explicit original nonparked flags, or actual surface tram footprint without positive parking flags and valid geometry. A parked, selfParked, unknown/invalid body in contact keeps the bounded wait. Nonblocking parked bodies and non-surface bodies do not falsely suppress an actual dynamic wait.
- Existing 2.5s zebra anticipation and detour-yield path keep their original bounded handling, and a coincident static obstruction on the exact original two-unit `walkable` samples is not an extended wait. No changes to the real movement sweep, crossing priority, detour geometry, actual route choice, static obstruction/replan fallback, persistence or manual stop.
- Time is accumulated separately per observed kind at the same held point. A continuous bounded obstacle still returns false at 30s and reaches the existing obstruct/replan/stop behavior. A long dynamic wait never cancels the route; status explains automatic continuation when vehicles clear and the existing manual cancel option. Dynamic elapsed time cannot immediately expire a newly bounded hold; intermittent bounded periods cannot keep resetting their finite budget. A verified successful physical stride clears the owning route's hold clocks, while stale route progress does not. Route identity, empty route and clock rollback checks are retained.
- No automatic new movement, retry request, telemetry, server polling or write. This is not a general traffic-flow fix or a guarantee that a vehicle in traffic will move. Unknown obstacles conservatively preserve the old bounded behavior; static geometry and rights are unchanged.

## Immutable paired source and validation

Official packed entry SHA256 `966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d`.

| Module | Original bytes / SHA256 | V3 candidate bytes / SHA256 |
| --- | --- | --- |
| guide | 33141 / `c9ede1b90ae1b1920bb631fee9ca77d47bf624203b96321953bed0156439e037` | 34016 / `3ece41563490507a3b85fa256fb3a1a3c5a2c4fd0cfef49f1e70198e9d1da94d` |
| city | 961683 / `02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72` | 963243 / `81bfc70f162dcafdad81b0728e10ac47c5c94bd6baccd9a2a6d4817aaab8bb2e` |

Both exact source inverses verified. Existing swept collision source `/city2d-traffic.js` SHA256 `c0995d486573e64e4f169438812aff89321e63db914a16f86e05f33162bb2380` is unchanged. Static source-contract tests were executed from actual immutable entry and actual extracted physical sweep: 21 geometry/classification cases, original 30s timeout, dynamic retention at 600s, finite parked/mixed/unknown/permanent ground cases, dynamic-to-bounded and bounded-to-dynamic transition and cumulative finite timer, physical progress/movement reset, stale/empty/new route, manual stop, source mismatch, exact inverse, original crossing priority and detour/physical caller preserved. Actual old city caller/new guide and new city caller/old guide extracted compatibility checks both preserve the finite original fallback; optional progress with old guide does not throw, and new guide progress still resets the hold. No cache bypass or new import key. Candidate city and guide both pass `node --input-type=module --check`. No isolated game, browser or server execution. 

To replay the source-only contract from a verified immutable entry:
`node tools/stage-r1263-pedestrian-crossing-retain.test.mjs <exact official entry file>`

This is paired source evidence only, **not official candidate gameplay acceptance or a release**. Independent V2 review, exact baseline recheck, unified queue, rollback and official normal-path repeated dynamic wait/resumption are still required before any publish claim. No production data, map, rights or game time changed.
