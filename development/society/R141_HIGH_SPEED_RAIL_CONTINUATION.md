# High-speed rail continuation candidate (#29)

The candidate is based on the shared integration head 37611980. It does not establish an exact R141 production build, deployment, or official acceptance.

- The existing authenticated high-speed boarding transaction adds the current native CID and official world epoch/role scope to a newly confirmed dual-clock ride. It still uses the existing gate, clock, generation, destination, fare and version-checked receipt/transaction. It neither buys a ticket nor posts a fare. The service record is persisted once.
- A different session for the same role resumes the same service and motion interval, without sending a second board request. For newly bound rides the client and server both reject a different role or world. Old unbound records keep their existing behavior and are not silently rebound (no migration or fake old motion).
- When arrival was committed but the frame reloads before placing the rider at the station, short-lived same-tab memory only identifies the pending arrival. Placement still requires the exact, latest server receipt for the same role, world, line and endpoints, plus recent authoritative arrival motion. It reads that receipt and consumes the memory once; it never issues a boarding or arrival action from an old record. Other tabs do not replay historical arrivals without that handoff.
- Scope is limited to fresh high-speed journeys. Ordinary railway, station hall saved-position work, legacy migration, ticketing, refunds, bindings, and production data are unchanged.

Targeted checks:

```sh
CITY_NATIONAL=1 node --test tools/city2d-rail-arrival-resume.test.mjs \
   development/society/world63-{rail-resume,legacy-rail-arrival,rail-next-stop,rail-cabin-rest,rail-cabin-luggage}.test.mjs
```

Before any production approval, verify the candidate’s exact server and loaded client bytes, then use a separately authorized QA account: naturally board the same G102, reload while in motion, let actual time reach arrival, and reload at confirmation without changing fare or balance. Verify the original destination station and no duplicate ride, fare, or arrival. These are not covered by the isolated tests alone. Roll back only this code change and its build if necessary; do not alter journeys or the ledger.
