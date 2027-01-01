# R1244 modern street render packet continuity — #29

Source-only candidate. The approved modern map uses the existing sealed anonymous model projection `createStreetPopulation`; it is NOT formal NPC presence, registration or movement authority. No official data write, runtime execution, alternative environment, or deployment was performed.

## Actual packed source proof

Cloudflare read-only GET `xile-world63-official/content/v2` returned the current R1244 packed content. The exact JSON gzip asset key `"/city2d-rebuild-population.js":"` occurred **once**. Decompression and SHA256 used actual current bytes, not the divergent repository copy. The current packed `/city2d-rebuild-game.js` SHA256 `07c0121fde8f7c678bcf2b5a7e4e04c82b50dc9ab8e0dc9d40363a3e634c1a55` imports the population adapter via `./city2d-rebuild-population.js?v=retail-current-model-v1` and constructs `createStreetPopulation(session,{enabled:binding.mode==='approved'})`; it consumes `population.ambient()` for the existing street walker scheduling and clears it on scene/visibility transitions.

- Current bytes 18323, SHA256 `855976367fb2370fb9d204f5f3e10cde91a8d639afd977a34dde42ad05a5949c`.
- Candidate bytes 19998, SHA256 `6a11b972e8f1abfe8e6f8b469e867be3b3d0c0a856f347dc1b3608c195963628`.
- Eight unique forward and reverse anchors; exact byte-identical inverse, SHA256 `855976367fb2370fb9d204f5f3e10cde91a8d639afd977a34dde42ad05a5949c`.
- Pure source composer: `tools/compose-r1244-street-packet-order.mjs`. Rejects mismatched source/output digests. Separate exact single-import anchor provided for designated shared host owner; do not replace the host.
- Candidate and composer static V8 body syntax parse passed (module import/export statements visually checked, no game or source execution). Full ESM node --check and actual authorized official QA remain distinct.

## Defect and bounded repair

The actual read acceptance code accepts a legal-looking successful packet unconditionally after viewer/pin/district/range checks. It lacks an accepted seal/clock watermark and a duplicate model-ID check, so a stale subsequent successful response for the same current owner/epoch/map/district may replace a newer trajectory, and duplicate plans may reach the overhead sample. Perspective alone has a separate dedup filter.

This candidate validates bounded unique model IDs and coherent owner seal/clock metadata before acceptance. Current-live watermark is compared only within the same viewer, district, map pin and epoch. Older seal sequence, older sealed time, older owner/scope game-time or inconsistent same-sequence sealed time cannot replace the newer accepted packet. Existing retry may retain a still-authorized packet only inside its original TTL, current exact scope, signed map and authenticated viewport, with its original freshness; otherwise it clears the packet/count. Historical or explicit elapsed-time rewind clears the live watermark. Genuine mode/scene changes reset it. No new request, timestamp, geometry, authority, data, identity, interaction, collision or formal state. Explicit owner refusal, invalid or duplicate response is not masked.

## Formal QA after owner integration

Only the current official game, using an authorized dedicated ordinary account and the project's original lawful scene refresh behavior:
1. Observe the same available model through normal latest seal update; stable source does not duplicate or reset motion. Do not manufacture model rows or spoof account data.
2. If the original authenticated service naturally returns a regressive same-owner/epoch response, verify the current valid view remains until its original deadline (or disappears when expiry/scope requires), with no new individual or prolonged authority. If such a response cannot be observed naturally, this failure scenario remains unverified.
3. On genuine viewport, building entry/exit, mode and map/epoch changes, ensure previous invalid visibility is cleared and normal local movement remains usable. Compare actual screen counts/labels and existing signed model ID—not formal resident presence.
4. Denied/malformed/duplicate owner packet must not be used; do not inject one into production. Distinguish source checks from actual official observations.

Do not publish or claim formal acceptance solely from this source candidate.
