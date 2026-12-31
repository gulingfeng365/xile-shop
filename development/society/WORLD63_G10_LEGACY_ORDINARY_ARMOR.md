# G10 existing ordinary legacy armor refresh/slot correction

## Actual old behavior

R838 already includes #1079 durability reserve and #1083 verified owner armor display. Those normal-format fixes are not repeated. An older valid ordinary catalog armor piece existing solely in `vitals.protection` still contributes the original location-specific shield and durability in `sceneCondition`, but its owner projection omitted the worn key; existing displayed wear/slot and shield disagreed. Explicit same-model equip erroneously restored the catalog maximum and ordinary stow either left the old piece active or unmasked it after the new slot was removed. This is directly reproduced using the exact deployed owner, original location reader and original shield projection.

## Limited compatibility correction

- For the owner's existing recognized ordinary head/torso catalog item, the original location reader decides which record is actively worn; a matching valid old-format item appears via the existing limited worn key projection. Raw vitals, historical data, locations and any other private fields are never exposed.
- The existing explicit normal equip/stow path can carry a verified active older ordinary item whose saved max agrees with its catalog spec through the already-existing durability reserve. It preserves the actual remaining number including zero; no new inventory count, entitlement, asset, healing or shield fill. An old incompatible/malformed recognized item refuses this state-changing action without modification; no arbitrary recomputation.
- Existing new slot (including explicit null) retains priority. On ordinary stow, keep an explicit empty slot if a same-slot historical record could reappear; raw older fields remain untouched. A masked old recognized item with no legitimate stored reserve cannot silently default to full, even if a different current item is still equipped. An unknown custom old piece is not promoted into a catalog item; its original raw field remains. The normal unrelated new-format pathway, existing shield model, existing recovery, ownership and all other state/permissions remain unchanged.
- No new schema, no migration batch, no account or formal operation. Only a future legitimate ordinary equip or stow could update that player's normal existing wear/reserve state; no production action occurred here.

## Actual isolated evidence

Native Node24.24.0 SQLite exact named published ordinary gear/condition/location and owner projection slices, final composed artifact:
- Old worn key missing while actual shield parts contain old piece; same-model equip erroneously full; stow old no-op or old fallback revives after new slot.
- New active legacy zero durability visible and preserved; compatible positive old head, original new format, swapping known slot, stow to explicit null, actual SQLite serialization/re-read, repair-free re-equip from existing reserve, old raw and item counts unchanged.
- Hidden same old key cannot refill if current other item active or explicit empty and no known reserve; legitimate current new piece retains exact reserve. Old custom data preserved but not reinterpreted; invalid durability/max/slot rejects unchanged. Another synthetic CID/generation reads only its own current state and retains its prior stored row.
- No production reads/writes. Existing canonical #1079 test file additionally gains two targeted compatible-old and masked-shadow cases for the full future source suite; the actual exact native regression above covers those same owner branches, no claim of unrelated full canonical suite rerun.

Real Chromium 158.0.8127.0, 390×844, original unmodified public armor cards, equipped slot bar, actual HUD and worn-protection binder + original same-scope stamp. Actual local HTTP and native SQLite synthetic state. Two lawful synthetic actions, ordinary stow then re-equip: legacy zero item displays worn/0; simulate background binder suspension and newly read same-role projection restores wear without local refill; actual reload after stow shows empty, base shield maximum and no worn breakdown; re-equip keeps zero; switch between two fixture role snapshots and back shows only correct respective current gear, no previous role's private card. No browser errors. This is an isolated real browser UI with owner slices, not actual Android OS background or live official command bridge/website acceptance.

## Pinned exact main candidate

```json
{
  "sha": "52d3d56aa0be00244ccfe86241202f851ca23473ca15f70e1f6220660e03f334",
  "inverse": true,
  "anchors": 5,
  "bindingsChanged": 0,
  "assetsChanged": 0,
  "sourceHashes": {
    "old": {
      "reader": "ce5ca87492c6d532dde5ed195b700ce28ce5572e6e6223230acdc77c26bf4331",
      "condition": "ba4b0e2460c3b142ef5273f61505a3564a6c86f187811da44150390a8ad48a67",
      "gear": "ab68ff14be070cc587aecc3730a1ce74d392c08b7629a87358883810fbf6155d",
      "view": "1b2644af10239bf9a565951d88ee03fc9016ae2b988ae54e07ff9252f8b351d6"
    },
    "next": {
      "reader": "ce5ca87492c6d532dde5ed195b700ce28ce5572e6e6223230acdc77c26bf4331",
      "condition": "ba4b0e2460c3b142ef5273f61505a3564a6c86f187811da44150390a8ad48a67",
      "gear": "fada390d8ab4c84ec5fd86ca92a35136e72e7fa6afb42dc8a7d659cba5c412ae",
      "view": "f36e9758cd22ce9ad9ca28af04cac2f1c225767ca75202e3d46597cd7a96ad4c"
    },
    "armorCatalog": "2d067c680ef8bf8496dd7982d224ded42ca3c30cc624c4929bf9b74b3c4a5603",
    "armorPanel": "10314abea86051b111130507c92bb469cbdeefa264ea33f1373a9cecc912bdbb",
    "renderer": "63d58b860ecb2bcd04553315553b5b8321d3abd2c0b5e25248a74c2fc7226d0a",
    "stamp": "5790bec7edf1f4486eea41549fda59bedc2963cb57847f3a13a88e965cbfb938",
    "protectionUI": "1b314f4e1d91b301cb3ec8c5aba49e0ce2815e63cb67b2a9609e0ca10a1eefa0"
  },
  "assetHashes": {
    "catalog": "8702ee10fd2f6726eb39d55cb419ef934d32711af2b24f474e866e1fc1bbe9f9",
    "panel": "7dd798a41a867e00860cca439dbddf52773377c6b4a25765aed205fb18f276e4",
    "ui": "98ede10bafa66471260c8db51e6245573ac7c638ca4d2425ac35c91770e8392f",
    "protectionUI": "1b314f4e1d91b301cb3ec8c5aba49e0ce2815e63cb67b2a9609e0ca10a1eefa0"
  }
}
```

R838 active 88c6ee35-0f3c-400b-9b9f-979779014c27, parent main `1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d`. Five exact existing owner/projection anchors; complete inverse restores exact original main. No changed public assets, bindings, other modules, role permissions or map. Existing unchanged actual armor UI asset hashes and precise source fixture are included above. Do not upload/deploy while publication is paused; eventual live acceptance needs authorized ordinary dedicated test role and no real other-player modification. No offensive action details or equipment implementation changes.

Derive limited exact ordinary owner/read and public UI fixture with `extractLegacyArmorFixture(main,exactMain)` from `tools/world63-g10-legacy-armor-packed.mjs` through existing trusted release tooling; no complete Worker or production player records are needed. Run:
```sh
node tools/test-world63-g10-legacy-armor.mjs /path/to/fixture.json
CHROMIUM_PATH=/path/to/authorized/chromium node tools/test-world63-g10-legacy-armor.mjs /path/to/fixture.json
```
Future source regression `CITY_NATIONAL=1 node --test development/society/world63-g10-armor-persistence.test.mjs`.
