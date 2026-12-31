# R877 QA1 rail browser query compatibility

## Historical record only · #1566

QA1 expired on 2026-12-29 at 01:49:49.231 UTC. This R877 snapshot carries no current approval. Do not deploy this package, extend access or run the archived account checks. It records a proposal for the then-current browser and gate. No live gate changes or evidence of boarding are included. The historical test results below have not been repeated. The regression file used imports relative to the repository root at the original revision.

## Original candidate notes

Original actual browser national sync always adds `?crew=0,<localCity>` to society POST. Original gate already verifies this route metadata, but added QA1 rail condition unconditionally denied any search string. Actual G901 browser rejection therefore recurred before original railway owner. Only change: the existing signed, time-limited QA1 exact rail branch can use the original one approved crew query, with boarding restricted to `crew=0,0` (origin city); duplicate, extra, wrong/range-invalid values remain denied. Existing no-query behavior remains; current actual original owner path continues to require same role/epochs, real timetable and CAS. No fare or role change, no expiry extension. Candidate not deployed, no claim of official boarding. All 132 native isolated checks passed using `CITY_NATIONAL=1` and verified source baseline `076b0855bb51bbc92a960623f588808ffc6de6f0`; copy `native-gate-regression.mjs` to that checkout root before running. Root alone may stage exact source after matching full baseline/inverse, bindings and serial release scope.
