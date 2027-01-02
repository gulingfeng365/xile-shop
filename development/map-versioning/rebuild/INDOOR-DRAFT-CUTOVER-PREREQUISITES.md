# Indoor draft cutover prerequisites, not activation

This deterministic static composer binds seven independently merged source artifacts. Inputs are exact raw bytes, gunzip decoded base64 for the first four:

- pack: #2554 evidence/reviewed-indoor-native-profile-pack-v1.json.gzip.b64
- child: #2556 evidence/indoor-municipal28-affected-preflight-v1.json.gzip.b64
- collision: #2559 evidence/indoor-draft-collision-position-preservation-v1.json.gzip.b64
- connectivity: #2561 evidence/indoor-draft-anchor-egress-connectivity-v1.json.gzip.b64
- owner: #2557 evidence/municipal28-owner-and-physical-delta-v1/owner-manifest.json (raw)
- road: #2558 review/evidence/municipal28-native-retention-delta-v1/package-manifest.json (raw)
- classifier: #2565 indoor-draft-collision-position-preservation.mjs (raw)

Use each source merge ref and SHA in the generated evidence. Import composeIndoorDraftPrerequisites from the adjacent module and call with a plain object of exactly these seven Buffer values. Canonical proof is JSON.stringify(result) plus newline, SHA256 2313129c100786e1917fe27b47ddddaa39c2c5ebdd78ed0c5d9008dbd0126696. Actual Node replay passed and rejected four altered inputs (extra approval flag, swapped collision file, whitespace-modified pack, altered classifier). This is static source data, not game or player data.

The original 12,341 lots, 37 source profiles, 38 floor bindings and 8 unique pairs match. Municipal28 exact child checks cover 2,435 affected and 9,906 reused; nonfinal only. 57,117.759 square metres of old reachable geometry becomes blocked, while no new-clear isolated open area or checked boundary probe is found. This is not an occupancy count. The old collision/connectivity reports preserve their actual creation-time pending review labels; the composer binds their later independently merged source refs, not rewritten evidence.

Original reached coordinates remain preserved by the original authoritative identity/position owner with normal automatic nonblocking saving, no sync freeze, recheck button, or entry/core re-projection. Defer incompatible new geometry until the original owner provides safe same-coordinate compatibility; no automatic movement, no private player lookup, no inferred right. Fresh final child/road source, real owner/room/door allocations, native serviceFloor/map-contract integration, signed map/release authorization, and official-site acceptance remain prerequisites. 2,572 room/door and 11,551 marker proposals are unassigned. The #2557 public ledger and #2558 road review are bound only as source at the same nonfinal inventory; 638 remaining historic edges are not proof of formal traffic operation. No runtime change, official write or activation.