# R1248 registered drive path contract review — source only

The actual modern R1248 host `8b3b0c0ab593722e506943277d3e2d48d0f3bf646e7ea214e17fb98a152989f1` and transport `c824c7fcd3946997b5424687713b3acb1aee2dab9e010d27f8018ebc3cb0cabd` still contain a sticky ordinary drive gap. #2373 handles original completed parking receipts; #2386 handles walking continuation; neither supplies a server-authorized changed-position car path. #2392 is only a same-position source stage. A long or changed-position gap still needs original owner commit authority.

Original source owner `development/society/world63-vehicle-parking.mjs` Git blob `76803cd5c2b510cbabea4382d39f7a7dbebc8d13` has:
- private title identity `[CID,generation,vehicleInstanceId,plate,purchased,model,city]`, and motion key adds original parking revision;
- only matching existing title/eligible vehicle, original signed driving authority, dry hull; motion samples over 5000 real ms can re-anchor same position only;
- original presence/outfit/vehicle commit must retain actual prior authoritative head, current identity, route geometry, time and concurrency fencing.

Client presentation title key in `site/city2d-depot-title.js` is `[city,model,purchased,plate,rentalExpiry/null]`. It cannot substitute for the private real vehicle instance ID or original insurance/rental access expiry.

This hardening preserves the original prospective/non-operational planner and adds:
1. An explicit original vehicle instance (legacy null only where the original owner has it), rental/insured kind and original access expiry in the trusted server-held head. Both key shapes are matched, including rental expiry. Owner must attest these fields and verify original eligibility with the authoritative world clock.
2. Single cumulative additive distance allowance: sum of positive per-segment excess budget must not exceed 12 units, even after earlier slow/still segments. The original per-segment cap and actual elapsed budget are retained.
3. Every trusted segment validator must return its exact current frame/geometry pin/sequence and covered region set. The original complete path coverage callback must return exactly their union. No false boolean shortcut, omitted or invented region from this layer.
4. Canonical private request payload is built from frozen accepted source values before asynchronous reads. The authentic committing owner must hash these bytes for its exact-payload idempotency and atomic same-head/fence transaction; no caller digest accepted.

The source-only Node ESM syntax check passed. No game, fixtures, isolated runtime, live data, official write, owner route, migration or deployment was executed. The planned path is an untrusted prospective validation result; neither historical movement nor collision, payment, injury, parking or authority is proven.

**Still blocked, not publishable**: genuine original owner anchor issuance, exact claim head and paired-row receipt digest, actual complete signed geometry/region fence and occupancy integration, verified timing, original CAS + exact-payload idempotency, postcommit authoritative read; then official QA of normal registration, delayed receipt, same/changed-pose, reverse motion, parking/down, refresh, owner generation/pin changes. Do not claim #2339/#2343 or #2392 completes nonblocking physical driving.
