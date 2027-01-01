# Current model committed-only renewal and settlement decoupling

## Release envelope
- Tested source ref: `dba83d0b3c479e5b56b9de8fe47375464b3ee7e9`.
- Exact owner runtime `pop-formal-current-activity-owner-runtime.source.txt`, 367,865 bytes; SHA-256 `82861c5fc62b78edf0eba680c3011a12a606cc114724081887f954f5d3f8531a`; Git blob `086492bae819e8f66f00a417b4d141c361294c1d`.
- No schema migration. The prior signed scope format remains valid. New renewal registration has a signed `registrationClockPolicy: committed-head-only` and uses exact authoritative committed state and durable predecessor cursors. Read-only status and authenticated scope registration no longer require a running or caught-up activity clock. Advance still requires original clock, scope, identity, and elapsed-time gates.

## Verified isolated runtime
Actual Workerd/D1 test executed by the authorized release coordinator on the exact tested ref: **1/1 pass, 38.81 seconds**. This is an isolated synthetic fixture, not production acceptance.
- Original 3 lanes, 1,535 initialized model actors.
- `committedOnlyRenewal=true`; retained prior current ticks: 3; newly written current ticks during registration: 0.
- GET status/HTML with paused or lagged clock: HTTP 200; actual advancement with paused or lagged clock: HTTP 409.
- Once the synthetic fixture advanced its real committed time and clock, 3 new current ticks resumed from the original durable heads; prior current and historical rows remained unchanged.
- Actual large signed JSON binding: 1,291 entries, 254 ms.
- Exact packed SHA matched; production writes: 0.
- Native SQLite 40/40; 1,291-partition preparation tests (585,570 people) 28/28; HTTP gate unit tests 16/16 (stubbed authorization/owner).

Reproduction: `R896_PACKED_DIR=<exact original R896 bundle directory> MINIFLARE_MODULE=<installed miniflare module> node --test tools/current-segment-packed.workerd.test.mjs`.

## Existing production read-only evidence
The previous exact production D1 read verified 1,291 distinct states and receipts, 585,570 initialized model actors across 291 districts, sequence 1–2, exact previous/current cursor hashes; cursor times 1805053434355–1805056278796. At that read, the committed head was v6642 / 1805056818283. No personal row data is included here. This was read-only and does not establish that a new scope was formally registered.

## Production release boundary
This envelope and tests authorize no production write or scheduling. The authorized release coordinator must independently use the freshly verified exact committed head and current durable predecessor; preserve immutable older records and all original activity protections. Formal scope registration is zero-current-tick metadata; any positive elapsed model activity or real economic settlement remains separately gated. Deployment, live authenticated website registration/status verification, and subsequent positive elapsed advancement are distinct outcomes.
