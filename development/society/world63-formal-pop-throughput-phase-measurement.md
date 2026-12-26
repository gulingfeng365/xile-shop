# Next formal population throughput measurement (design-only)

## Measured outcome and stop condition
R623 3×512: 7,996 ms; R625 7,904 ms; R629 8,094 ms. All 1,536 identities/ages verified, 1 existing appointment, 0 new employment, 0 writes. R629 did not improve speed. Nominal single-batch 683,173/h; not sustained. 2M/h requires 1,536 per <=2,764.8 ms under sustained conditions. All official test configs returned OFF. Do not rerun the same three resident slices.

## Timing contract (no new population read permissions)
For one independently authorized operation, collect only nonnegative finite wall-clock durations, sizes and outcomes, no UID/CID/PN, DOB, original ordinals, token, scope secret or raw SQL values. A request-local collector is cleared on completion/timeout. Avoid reporting CPU time as wall time or using elapsed time as an authorization proof.
1. Outer owner-gated route: auth, immutable configuration validation, D1 scope group snapshot, clock.
2. C38 formal group owner: first pinned bridge load (boolean cold/miss), clock, fresh local signature/range/revocation validation, local mapping/CID proposal phase.
3. Each group phase: first-lane arrival to last-lane arrival (queue wait), actual D1/IPC execution. Initial scope, source group, initial collisions, final archive, final six-statement snapshot.
4. Private source group: nested full archive authorization elapsed, catalog row generation elapsed, full private method elapsed. No archive claim or source profile in metric.
5. Final aggregate: total wall, fully verified count and completed groups, no new employment/writes. Preserve actual per-slice proof object and independent final current scope/collision checking. Failure yields zero completed group proof, not fabricated ages.
Timing-only instrumentation, not production active until root authorizes a deployment. Existing v1/single and v2 group endpoints remain capped at approved 1536. No wider private RPC, no cross-request authorization cache.

## Why current design may still be slow
All R623/R625/R629 parallel trials involved one action after a new temporary Worker version, so each may include cold module/bridge materialization. The observed one-time wall times cannot distinguish this from D1 inter-region service wait. C38 cold bridge reads and hashes actual 296 immutable district ranges and verifies signed owner manifest; active permit must still check live revocations and current range. The prior official sequential R622 cold 64 was 7071 ms vs hot 512 3922/4659 ms; this is suggestive, not phase proof. R629 reduced transport calls, but fresh timing required to find the residual bottleneck. Keep the private historical catalog isolated; do not move it into public assets.

## Candidate architecture if phase evidence supports it
Existing private origin and permanent archive verifier use the same physical election D1 database (verified binding identity). Current nested archive verification uses two origin D1 scope/package/current-revocation reads plus two permanent-archive D1 claim/source reads and nested service RPC. If this is dominant, introduce a narrow *additive* existing private permanent verifier operation: one atomic SQL snapshot with exact existing source package, latest applicable station seal, signed permanent archive claim, authority pin and every existing revocation predicate. Verify original Ed25519 claim with existing trusted public scope, exact source/station proof, package hash and all 500-part aggregate/fence constraints. Recheck the same live immutable fields and revocations after verification before returning minimal receipt. Keep final independent current archive and formal scope/collision checks after source rows. No new binding, public route, authority expansion, cross-request caching, copying raw source, or modification of political/electoral data. It may be safe to reduce two nested read pairs to two same-service snapshots, but only after focused equivalence proof: wrong/latest-station, signer/key revocation, publication/authority/roster revocation before/after, changed package/claim/root, old caller compatibility. Do not remove an existing independent revocation fence to improve a metric.

## Separate authorization needed before new production rate test
A meaningful warm/sustained comparison requires *new distinct* approved slices in one explicit bounded campaign, not another repetition of the same 3. Keep each slice <=512 and current group <=3; owner approves campaign scope and total explicit ordinal windows, expiry, resource/concurrency ceiling and stop on any unresolved failure; all identities remain private and no formal jobs/finance/identity writes. Example design only: 10 independent groups (15,360 residents) with separate, preapproved nonoverlapping windows and one sequential/limited concurrent campaign. Report cold group separately and sustained elapsed/completed unique verified count; do not infer an hourly steady rate from one request. A 10-group campaign is not authorized by this design and must not be deployed/enabled without specific owner approval. No manual HTTP workarounds. If user approves compact isolated checkpoint, run national #905 read-only source and authorized isolated DB sink proof, report compact persisted receipts separately from actual domain materialization. Production source and prior formal storage stay unchanged.

## Acceptance decision
If warm phase measurements demonstrate the dominant latency and actual independent group test improves throughput without weaker integrity, consider the narrow architecture above. Otherwise keep current correctness PASS read path and redirect to confirmed bottleneck. User goal 2M/hour is not met by local fixture, sampled rate, checkpoint-only throughput, or generated demographic counts.

## R632 actual diagnostic and next candidate
Distinct 3×512 official sample checked 1,536/1,536, 1,189 adults/347 minors, materialized0/new employment0/writes0. Wall7,582ms, whole7,837ms. Cold bridge2,154ms, private archive1,055ms with catalog0 measured wall, final archive1,404ms, final D1 snapshot1,156ms; all phase queues0. Cold bridge plus two archives plus final snapshot account for 5,728ms (~75.5%). Main phase sum7,221ms; ownerGate255ms and routeScope361ms. Even excluding cold bridge, nominal 5,428ms/group is only about1.02M/hour. No evidence of source catalog compute bottleneck. Official sample rate ~729k/hour, not sustained. Scope OFF. See #922 official proof comment8106238782.

Measured bottleneck now supports narrowly additive same-physical-D1 atomic archive verifier #926 + origin consumer #927. Original signed private station/package/Ed25519 proof and all revocation checks retained; native old4 D1 reads vs new2 same minimal receipt, six after-first-snapshot mutations denied, actual named Workerd RPC proof passes. No cross-request authorization cache; independent final archive recheck remains unchanged. Not a performance claim until separate actual evaluation.

## Exact proposed distinct campaign (design-only, not activated)
Six groups, each 3 distinct districts ×512 residents =9,216 unique formal ordinal positions. All 18 intervals verified using one current read-only D1 metadata query against exact active epoch/manifest/tranche and district bounds at worldVersion5163; no identity source call or production write. This is not permission to start; no expiry/config binding is generated here. Each group stays at existing max3 lanes and max512 each, one owner operation at a time, no automatic retry. To get warm context use one separately approved campaign scope with an explicit fixed group list, not six Worker deployments. The per-group archive and final formal revocation/collision checks must stay live; only immutable signed content-addressed allocation geometry may be reused. A fresh owner authorization/expiry and explicit campaign control design required before any actual operation. If every group returns verified complete, report first cold group separately and subsequent warm unique completed count / elapsed; if bridgeCold reports another miss, label it and don't assume warm. Final campaign elapsed includes actual gaps and no duplicate count; do not extrapolate sustained throughput from one group. Stop on initial failure, partial, timeout, revoked scope, or owner expiry.

```json
{
  "mode": "design-only-no-activation",
  "scope": {
    "epochId": "national-initial-world.formal.v2",
    "epochAt": 1802479753842,
    "manifestId": "abca3870754dc31f738a139ab1b95d921c3752bde5f2ddcd2156fb578ee28cde",
    "sourceIdentityRoot": "4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274",
    "allocationHash": "59e4ab46617ca965d1d56f30dd4df72fe3180b12827255346f39e5ff3bca7280",
    "baseRangePlanHash": "12f1c79176423a8874467a3c2aa4b134a796c443cf9e6902801dc36e01dbb116",
    "appendTrancheId": "e135e65668fae5e1834bf1f34ef31cd12dc18b66d5170c33c3b37549fbf18a62"
  },
  "groups": [
    [
      {
        "group": 0,
        "lane": 0,
        "originDistrict": "YD-BC-01-D01",
        "city": 33,
        "firstOrdinal": 1025,
        "count": 512
      },
      {
        "group": 0,
        "lane": 1,
        "originDistrict": "YD-XL-XLC-D05",
        "city": 0,
        "firstOrdinal": 17631025,
        "count": 512
      },
      {
        "group": 0,
        "lane": 2,
        "originDistrict": "YD-YL-05-D04",
        "city": 21,
        "firstOrdinal": 24991261,
        "count": 512
      }
    ],
    [
      {
        "group": 1,
        "lane": 0,
        "originDistrict": "YD-BC-01-D01",
        "city": 33,
        "firstOrdinal": 1537,
        "count": 512
      },
      {
        "group": 1,
        "lane": 1,
        "originDistrict": "YD-XL-XLC-D05",
        "city": 0,
        "firstOrdinal": 17631537,
        "count": 512
      },
      {
        "group": 1,
        "lane": 2,
        "originDistrict": "YD-YL-05-D04",
        "city": 21,
        "firstOrdinal": 24991773,
        "count": 512
      }
    ],
    [
      {
        "group": 2,
        "lane": 0,
        "originDistrict": "YD-BC-01-D01",
        "city": 33,
        "firstOrdinal": 2049,
        "count": 512
      },
      {
        "group": 2,
        "lane": 1,
        "originDistrict": "YD-XL-XLC-D05",
        "city": 0,
        "firstOrdinal": 17632049,
        "count": 512
      },
      {
        "group": 2,
        "lane": 2,
        "originDistrict": "YD-YL-05-D04",
        "city": 21,
        "firstOrdinal": 24992285,
        "count": 512
      }
    ],
    [
      {
        "group": 3,
        "lane": 0,
        "originDistrict": "YD-BC-01-D01",
        "city": 33,
        "firstOrdinal": 2561,
        "count": 512
      },
      {
        "group": 3,
        "lane": 1,
        "originDistrict": "YD-XL-XLC-D05",
        "city": 0,
        "firstOrdinal": 17632561,
        "count": 512
      },
      {
        "group": 3,
        "lane": 2,
        "originDistrict": "YD-YL-05-D04",
        "city": 21,
        "firstOrdinal": 24992797,
        "count": 512
      }
    ],
    [
      {
        "group": 4,
        "lane": 0,
        "originDistrict": "YD-BC-01-D01",
        "city": 33,
        "firstOrdinal": 3073,
        "count": 512
      },
      {
        "group": 4,
        "lane": 1,
        "originDistrict": "YD-XL-XLC-D05",
        "city": 0,
        "firstOrdinal": 17633073,
        "count": 512
      },
      {
        "group": 4,
        "lane": 2,
        "originDistrict": "YD-YL-05-D04",
        "city": 21,
        "firstOrdinal": 24993309,
        "count": 512
      }
    ],
    [
      {
        "group": 5,
        "lane": 0,
        "originDistrict": "YD-BC-01-D01",
        "city": 33,
        "firstOrdinal": 3585,
        "count": 512
      },
      {
        "group": 5,
        "lane": 1,
        "originDistrict": "YD-XL-XLC-D05",
        "city": 0,
        "firstOrdinal": 17633585,
        "count": 512
      },
      {
        "group": 5,
        "lane": 2,
        "originDistrict": "YD-YL-05-D04",
        "city": 21,
        "firstOrdinal": 24993821,
        "count": 512
      }
    ]
  ],
  "metadataProof": {
    "verified": true,
    "worldVersion": 5163,
    "distinctIntervals": 18,
    "uniqueCount": 9216,
    "sourceReads": 0,
    "writes": 0
  }
}
```
