# XL-MAP-02 H: local public source registry HTTP concurrency

This is an independent, bounded **loopback Node HTTP** workload of A's unchanged
public source registry read handler. It does not connect to the live site, use
player identities, or write to any formal source. It is not Cloudflare Worker
load, D1 I/O, browser game FPS, a gameplay simulation, or production capacity.
Do not extrapolate these request rates to player concurrency.

## Run and verify

Use the exact authorized local candidate archive, A's independently pinned
source tree, and Node. The script accepts only 1, 8, or 32 concurrent local
request loops, and listens exclusively at 127.0.0.1 on a random port.

```sh
XL_MAP_A_DIR=/path/to/composed/development/map-versioning \
XL_MAP_A_ARCHIVE_DIR=/path/to/verified-public-archive \
XL_MAP_A_ARCHIVE_DIGEST=<exact-64-hex-digest> \
node development/map-versioning/xl-map-02-h-registry-http-load.mjs 8
```

Actual 296 source districts are enumerated from the original region file. Each
contributes its original district pin, first page of original public building
refs, and first exact available source-record building with a verified digest
(if no such building exists it is counted, not fabricated). The page and exact
object are each requested once normally and once using the matching ETag.
Every eighth district has three negative requests: current matching ETag with
before-read denial, matching ETag with after-read denial, and stale registry
pin. Every expected success status, full byte length, SHA-256, and strong ETag
is independently calculated from the pinned direct reader result. Every
response status/body/tag and total authorization phase count must match; any
error causes the benchmark to fail. Denied/stale requests must not disclose a
304 or source data. The workload digest and status counts must match across
concurrency levels and repetitions.

The bounded LRU is reopened with eight blobs / 4 MiB. Process peak RSS includes
discovery and the benchmark client as well as the local server; the OS cache
is not reset. No latency threshold is a product SLO.

## Exact measured candidate (2026-12-28 UTC)

Integration source R860 `6d651164aeb67826f331bd37f3abf4960bc067cc`, A source
`7b741ee616df122b0149c4b81238fe1774a94d7d` (R850 original registry geometry).
Current append archive `99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772`
and registry `baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa`.
70,992 original public source objects; 73,742 district refs; 296 districts;
296 distinct real building IDs sampled, no empty building pages.
Workload SHA-256 `039de32ec1a61b6f2c4e10006c2c26b63c5a03e0d48c7e831330b26e6a696732`.
Nine separate process runs, three per setting, each exactly 1,591 requests:
888 HTTP 200, 592 HTTP 304, 74 HTTP 403, 37 HTTP 409; 1,591 before-read and
1,517 after-read authority calls. All nine passed; 14,319 requests, no
unexpected statuses, bodies, tags, authorizations, or archive corrupt reads.
Invalid concurrency 1000 and wrong archive digest both exited nonzero.

| Concurrent local loops | Requests/sec range | P95 range, ms | P99 range, ms | Whole-process peak RSS, MiB |
|---:|---:|---:|---:|---:|
| 1 | 692.49–780.72 | 4.06–5.55 | 10.54–10.96 | 269.78–275.88 |
| 8 | 698.25–726.74 | 19.29–20.02 | 27.58–52.26 | 271.94–274.33 |
| 32 | 647.65–720.84 | 54.91–63.53 | 275.03–356.40 | 265.60–272.21 |

This local single-process run shows higher queue latency under concurrent
requests, not throughput scaling; P99 is particularly sensitive at 32.
Even when a tag yields 304, current authority and source reads are rechecked.
The 32-loop result is therefore a concrete local bottleneck signal, not
evidence of a production overload or production capacity. The actual release
integration owner must independently validate normal deployment, representative
mixed gameplay traffic, Worker/D1 limits, device performance, and long-duration
load under authorized conditions.
