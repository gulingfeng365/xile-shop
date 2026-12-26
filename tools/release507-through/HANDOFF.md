# #507-C existing physical G901/G902, protected zero-fare candidate

Status: isolated exact Worker verification, **not deployed, not merged, not website acceptance**. R508 Git 8f25bddd56509c78bc97adb04f19f5a3eefdd3b9 / worker SHA bd41ba41bdbcf70350521e56216a76bdad01a56662960a41778f31f92ea01942; candidate 1d06319015128b35f34e7b5f375d6b5108e449800369fa7668c12b162e6c3bee. All five external modules unchanged. Requires latest formal base reassembly, current actual in-flight audit and explicit feature binding approval to become active; default-off source never authorizes opening a new production ticket service. No payer, fee, new track, migration, or existing player operation.

Rebuild on the exact source: put formal Git baseline site/city2d-transit.js in BASE_SITE, use SOURCE_ROOT at this PR head. Extract exact predecessor Worker and all five actual auxiliary modules. Run:
```
XL32_DELTA_FILE=delta-full.json node tools/release507-through/build-through.mjs INPUT OUTPUT BASE_SITE SOURCE_ROOT bd41ba41bdbcf70350521e56216a76bdad01a56662960a41778f31f92ea01942 EXTRACT
CITY_NATIONAL=1 node tools/release507-through/verify-through.mjs INPUT OUTPUT bd41ba41bdbcf70350521e56216a76bdad01a56662960a41778f31f92ea01942 1d06319015128b35f34e7b5f375d6b5108e449800369fa7668c12b162e6c3bee EXTRACT
CITY_NATIONAL=1 node tools/release507-through/verify-http.mjs OUTPUT 1d06319015128b35f34e7b5f375d6b5108e449800369fa7668c12b162e6c3bee EXTRACT
```

R508-through-delta.json is independently reproducible from verified predecessor using descending UTF-16 offsets, checking the full source SHA and old range SHA before every insert. This transport contains changed bytes only. R508-through-manifest contains actual generator evidence.

Results: actual local Worker and isolated in-memory DB, signed normal sessions, synthetic 1.5x monotone motion. G901/G902 each 10 stops, 9 legs, 11410 real seconds planned run, 80 seconds dwell; explicit feature gate, incorrect gate and forged departure rejected, pre-arrival denied, stop/cancel persisted, continuation/refresh/replay exact, all nine history entries same departure and balance 100 unchanged. Existing R508 G102/K102 single tickets signed by predecessor and migrated to candidate unchanged, complete normally; ordinary account no debit. Actual isolated HTTP signed entry and versioned module graph 200, response byte equality. 4/4 tests. There was no natural 3h10m10s wait, production binding or live role state mutation. Full rail network, new track geometry and fares remain outside this slice.
