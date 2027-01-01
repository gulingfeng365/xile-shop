# Exact durable large-scope read repair

## Verified release artifact
- Tested exact source ref `bdfe9c2e0a091591ea6877aab619e5116bd99c01`; later fixture-only long-ID adjustment does not modify the runtime.
- Runtime archive: `pop-formal-current-activity-owner-runtime.source.txt`; 369,905 bytes; SHA-256 `5098abc8db9eb8680cfc7492f8ea5f44ddfa427750e76e5bee80a03055f50ed7`; Git blob `cc584d915f7c94518fc5fb8fb3c3edc41205f0d8`.
- The complete signed canonical scope is compared byte-exactly within D1 using binary equality. Only small exact immutable metadata is returned to Worker. The production private compiled scope supplies advance; the bounded source-level compatibility reader remains protected by full original signature and exact row checks.

## Actual isolated Workerd/D1 verification
Authorized release coordinator executed the original three-lane Workerd/D1 fixture and large durable snapshot regression on the exact source ref above: **1/1 passed, 28.692 seconds**.
- Canonical large scope: 1,083,391 bytes. Tampered large scope: 1,083,401 bytes. Both exceed 1 MiB.
- Exact durable GET HTTP 200; expired durable GET HTTP 200; already-durable fixture open returned no-resubmit, no new baseline or tick.
- Tampered durable GET HTTP 409; baseline and current-tick counts unchanged throughout large-row checks.
- Original 3 partitions / 1,535 initialized actors and committed-only frozen renewal regressions passed; real D1 large signed JSON bind measured 197 ms.
- Packed SHA matched above, production writes 0.
- Separate actual Native SQLite 40/40, HTTP gates 16/16 and >1 MiB binary JSON equality positive/negative passed.

The oversized rows in this isolated fixture are explicitly synthetic preexisting durable snapshots, not proof of 1,291 actual partition admission. Reproduction:
`R896_PACKED_DIR=<exact R896 bundle> MINIFLARE_MODULE=<miniflare module> node --test tools/current-segment-packed.workerd.test.mjs`.

## Production boundary
Production previously confirmed the authorized renewal was already durable, with 1,291 distinct partitions / 585,570 initialized model actors, exact predecessor chunks, 1,308 existing current ticks, 4,773 older historical ticks, and committed world head v6642 unchanged. The incident was the return of a large scope row to the Worker, not a basis to create another scope. This repair only replaces the authorized owner runtime; existing formal scope JSON, signature, timestamps, clocks, economic records and all tick data remain untouched. **Never resend the formal open request.** Verify the authorized replacement with read-only GET and the unchanged D1 durable evidence. This envelope records isolated tests, not a completed formal deployment.
