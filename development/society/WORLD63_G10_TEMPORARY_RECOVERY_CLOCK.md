# G10 temporary recovery clock continuity for old/current retained characters

## Exact R838 defect

The original player temporary recovery function accepts the legacy explicit `combatKnockdown.until` as a recovery deadline; the corresponding NPC function ignores that same field if no newer timer was saved. Valid old NPCs therefore remain in the temporary low-life/shield state across repeated progression/refresh. The four existing progression loops also treat a legitimate original timestamp `combatInjuredAt:0` as false even though the exact original player's pure recovery function recognizes it. A malformed negative deadline could formerly authorize instant refill when evaluated alone. Existing ordinary NPC progression also filled a missing CID from an old model ID (or vice versa), unrelated to recovery authority.

## Narrow change

Use one existing temporary recovery deadline contract across players and NPCs: current explicit recoverAt, then actual existing knockdown deadline, then existing injury timestamp plus the original unchanged configured recovery interval. Original integer zero timestamp is not skipped; a lone zero deadline without valid original injury/knockdown evidence remains an ambiguous legacy sentinel, not recovery proof. Non-safe/negative/malformed/missing clock and contradictory injury ordering cannot authorize refill; future deadline not applied early. No new injury evidence, recovery timing, life/shield arithmetic, game asset rules, role or authority. Existing historic terminal roles remain untouched. Ordinary NPC recovery preserves exact present identity fields and no longer derives a missing CID/ID from a different old field; registration authority stays separate. Existing street model map-key contract unaffected. No batch conversion, production database/roles/time/permissions or official execution.

## Actual isolated execution

Exact original published owner, current original policy/location/condition and life snapshot/guard, native Node24.24.0 SQLite: old actual epoch-zero skip and NPC-only knockdown deadline reproduced. New all four original entity groups (retained player, nested scene unit, NPC roster, street model) read and recover only at their persisted legitimate deadline, not before or again. Original policy unchanged, original life guard and actual CID/generation/IDs unchanged; malformed negative/unsafe/order/missing clock and lone zero sentinel denied, valid explicit zero accepted; historical terminal archive remains exactly as saved; id-only legacy model keeps that ID alone without new CID. One isolated transaction and second read/replay no extra write. Extra direct old-source V8 regression confirmed same defect/fix.

After cloud environment recovered, installed authorized public Chromium 158.0.8127.0 in isolated scratch; actual 390×844 browser with exact unmodified public HUD, local HTTP and the same actual native SQLite recovery owner. Before synthetic fixture clock reaches original due, actual HUD shows low life and shield; at original deadline valid retained actor recovers, user-visible bars show full existing values. Real browser reload retains corrected values; switch to historical terminal archive shows recorded zero, no invented revival; back to NPC stable. Exactly one synthetic recovery commit, no browser error. This is isolated native and local-browser execution with synthetic test clock and roles, not real time advancement, real gameplay action, actual website or production write. Canonical targeted regression also added for future source suite.

## Exact reversible candidate

```json
{
  "sha": "f29b51b5e5cb44a8292ec9cab3c238011d9094ee75f730ec6a7e67f72886ac5a",
  "inverse": true,
  "anchors": 9,
  "bindingsChanged": 0,
  "assetsChanged": 0,
  "sourceHashes": {
    "old": {
      "reader": "ce5ca87492c6d532dde5ed195b700ce28ce5572e6e6223230acdc77c26bf4331",
      "condition": "ba4b0e2460c3b142ef5273f61505a3564a6c86f187811da44150390a8ad48a67",
      "policy": "f25d949aca1dc39d8b2b434e61d6ad5e31b9068662d422387867d8903f3a956d",
      "recovery": "b249ba6e43f3fe011e452e944af2c937a54484e46a099782952ce064c24a8e87"
    },
    "next": {
      "reader": "ce5ca87492c6d532dde5ed195b700ce28ce5572e6e6223230acdc77c26bf4331",
      "condition": "ba4b0e2460c3b142ef5273f61505a3564a6c86f187811da44150390a8ad48a67",
      "policy": "f25d949aca1dc39d8b2b434e61d6ad5e31b9068662d422387867d8903f3a956d",
      "recovery": "d7960c3e995db84e9435654028edcebc87565d3155cf26fd30705142c55f4249"
    },
    "hud": "1b314f4e1d91b301cb3ec8c5aba49e0ce2815e63cb67b2a9609e0ca10a1eefa0"
  }
}
```

R838 active version 88c6ee35-0f3c-400b-9b9f-979779014c27, main `1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d`. Nine exact original recovery/progression source anchors, complete inverse, no asset/binding/other-module changes. Canonical source anchors compose with #1368 in either order; independent candidate. Publishing explicitly paused and no live data accessed/written/deployed.

To reproduce actual source slices from the authorized current exact main, use `extractRecoveryFixture(main,exactParent)` from `tools/world63-g10-temporary-recovery-packed.mjs` in existing trusted release tooling. No whole Worker or real player data needed:
```sh
node tools/test-world63-g10-temporary-recovery.mjs /path/to/fixture.json
CHROMIUM_PATH=/path/to/authorized/chromium node tools/test-world63-g10-temporary-recovery.mjs /path/to/fixture.json
CITY_NATIONAL=1 node --test development/society/world63-g10-temporary-recovery.test.mjs
```
The last is source-level canonical test, not a claim of an unrelated complete suite run. Any official live verification must wait for publication resumption and authorized existing dedicated QA scope, no real world-clock/role alteration for this test. #29/#32.
