# XL-MAP-02 H: actual candidate pinned-shard client HTTP workload

This loopback-only workload runs the unchanged A39 pinned-shard client against
the unchanged original source manifest HTTP handler. It is **not** the real
game renderer, production server/Worker/D1, an actual navigation simulation,
or a capacity estimate for concurrent players. No production host, account,
credential or actual data write participates.

Run with the exact A source:
```sh
CITY_NATIONAL=1 XL_MAP_A_DIR=/path/to/development/map-versioning \
node development/map-versioning/xl-map-02-h-shard-client-load.mjs 4
```

Only 1, 4 or 8 local concurrent loops are permitted. Each of the exact 296
districts gets a new private client with the original default bounded cache.
Select that real district once cold, and immediately repeat the same
selection warm. The independent full manifest oracle enumerates the actual
source tile holders and seams and compares every returned source dependency
ID, digest and current pin. Navigation is explicitly unknown in both results.
Each district authorization scope is restricted to that exact original
dependency set. All responses and authorized read counts must match; each
client clears its selection and cache before the next district. No
cross-district cache sharing or warm-start shortcut. This is deliberately
different from A39's nationwide walk using one reused cache, so cold byte
counts should not be compared as if the two workloads were identical.
Each loop waits for its own individual HTTP requests. The bridge observed
at most one active handler because the underlying local handler does mostly
synchronous work; the concurrency figures are local request loops, not
simultaneously executing Worker invocations. The local OS/cache/compute is
not a controlled production service environment.

## Independent measured workload

Exact A39 `8e8c272a8a0700f261f9fd69328e7032062cb370`, composed with current
integration source #1504 `2c169867c6856b4472960d4d6a1367b1acbc9a82` (R861 QA
source), original R850 geometry source
`df9f7d64ef055fa51ee71226381734b749f8b79e`, original manifest digest
`f3650edd84f62293298d85b7b6a5efb2d315c417bad084a09e5a6995775d5044`.

Source dependency digest
`6de07f8bb257fa49fccadf40adcf6a14bdd14653a1811719b2c9da88b4e40a04`;
full source observation digest
`22a631f166d852b99fee76c6596ce69f1de9289339646d31f234110c292e936c`.
In nine fresh-process runs (three per local concurrency setting), all
296 cold and 296 repeated selections per run agreed with the same
exact source oracle. All 48,420 requests across nine runs were the
expected responses; each run had 2,690 cold 200 responses totaling
106,808,158 body bytes, followed by 2,690 conditional 304 responses
with **zero body bytes**. Each run made 5,380 source authorization
checks and zero out-of-scope requests. Peak one-client cache bytes
524,547. Unsupported concurrency 1000 was rejected before setup.

| Local concurrent loops | HTTP requests/sec range | Cold selection P95, ms | Repeated selection P95, ms | Whole-process peak RSS, MiB |
|---:|---:|---:|---:|---:|
| 1 | 454.10–532.68 | 27.07–32.76 | 23.82–31.48 | 268.21–283.96 |
| 4 | 503.55–592.44 | 87.45–123.71 | 83.67–104.84 | 319.21–332.55 |
| 8 | 500.26–591.17 | 216.58–224.29 | 202.77–242.79 | 361.18–384.62 |

The exact warmed payload bytes were eliminated, but current authorization
and source validation still run. Repeated selection latency therefore does
not necessarily fall in proportion to payload bytes. At higher concurrent
loop counts, P95 increases without proportional throughput gains; that is
a local bottleneck signal, not a production overload measurement. This
bench complements, and does not replace, A39's real two-width browser
revocation, stale-pin, malformed304, and source dependency checks.
