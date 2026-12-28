# G10 警局一楼室内接警初核

## Defect / scope

In the existing named police owner, `recordPoliceCall` can record an ordinary caller's room and position, but creates a numbered receipt only when `deskCity` accepts a street position. A caller standing in the canonical first-floor police station therefore gets “待核实现场” with no case number, and the same-city duty officer sees no actionable queue. The previous source reproduces this directly in the isolated native test.

This candidate recognizes only the canonical first-floor public police station room and bounded indoor coordinate domain; the existing actual public police firm must be open, unsealed and not private. These fresh presence coordinates are still a **visual lead**, not an authoritative motion/arrival claim. This is initial desk inquiry, not automatic dispatch, field arrival, law violation, fine or permission. Prior unnumbered records are not backfilled or rewritten; legitimate street dispatch and existing case/identity/shift authorization continue unchanged. An unassigned attached location is honestly reported.

The phone displays the actual server-declared review-only mode and suppresses the field action. The server also explicitly rejects direct dispatch requests for this indoor mode, even after a valid same-city claim. Queue projection adds only a boolean false; caller projection adds only a bounded enum; no identity, indoor coordinates or new private fields are disclosed. Existing role, generation and same-city restrictions remain.

## Actual isolated acceptance

- Native Node 24.24.0 SQLite in-memory fixture runs the **exact published named police owner** before/after and commits only synthetic rows/receipts. Old indoor queue empty -> new numeric inquiry; same-city claim and close, wrong city/ordinary/preview refusal, direct indoor dispatch denied with transaction unchanged, prior unnumbered history retained, original street claim/dispatch, previous generation not exposed. Ten boundary fixtures reject wrong floor/room/city/bounds/closed/private/sealed/preview. Synthetic transactions: caller claim+finish and normal street call/claim/dispatch, six committed total.
- Real Chromium 158.0.8127.0 at 390×844 uses the exact patched official public phone slice with actual local HTTP and the actual named owner/SQLite. Four separate synthetic contexts. Caller phones from police station; correct receipt; duty officer refreshes, claims, sees review-only label and no dispatch control, finishes; caller refreshes and sees completed without dispatch. Wrong-city and ordinary contexts show no claim; three synthetic actions, zero JS errors, no field assignment.
- This does not exercise the entire production Worker authentication/persistence bridge or claim official website operation. No production data, calls, roles, positions, assets, permissions, clock or deployment changed. Publishing is explicitly paused.

## Exact packed baseline / rollback

Active deployment 6091cf53-673b-4a1b-af87-7585aac29a79; version 88c6ee35-0f3c-400b-9b9f-979779014c27. Parent main 1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d. Independent exact owner 11 anchors + public phone 8 anchors, cache chain only city2d.js/open-world.html; 0 binding/static-map changes. Full reverse restores every original byte.

```json
{
  "sha": "900e068854010a7ae97601926199d9b2d03a3d79e989194d4aad240bd6d249db",
  "assets": {
    "pocket": "83b6abae109171cb1a80c3f4d9243d04aad8a068638872ac0f62e9cc7f60758b",
    "city": "2f15eedbd9728c4d3510d411a3c8b502d5218171c224893f7e7a007de2bc219b",
    "shell": "581eee13d2efb3ca015bd0fcf2c5135fe3c1c5162a462d36452ad8ce27b028ca"
  },
  "owner": "681c5b59c6247b254f53c6700f43e3343e7fb3d6f15404e1dcb4069dce18a57c",
  "inverse": true,
  "serverChanges": 11,
  "phoneChanges": 8,
  "bindingsChanged": 0,
  "staticMapChanged": 0,
  "fixtureProof": {
    "legalSha": "fcf310ac7883a54061c31f13c40b2f241f254cbcd1491f06bf7ec7e364f7c58a",
    "pocketSha": "0ed40cfc4bc7be31a7e137c59a66a512bce2f1c36bccc826d86eb3627d10c54a"
  },
  "deployment": "6091cf53-673b-4a1b-af87-7585aac29a79"
}
```

Obtain the authorized exact current main module in the trusted existing release tooling (no player records), then import `extractStationIntakeFixture(main, exactParent)` from `tools/world63-g10-station-intake-packed.mjs` and write its small source-only fixture locally. No complete Worker or production user records are needed in the fixture. Run:

```sh
node tools/test-world63-g10-station-intake.mjs /path/to/fixture.json
CHROMIUM_PATH=/path/to/authorized/chromium node tools/test-world63-g10-station-intake.mjs /path/to/fixture.json
```

For a future authorized serialized release, use `composeStationIntake(main, exactParent)`; any other parent requires a new exact pin/review. The composer must not upload or deploy. Formal QA requires existing separately authorized ordinary test caller and real same-city on-duty authorized tester; no new police appointment, gate or fictional real records created by this candidate. #29/#32 tracked; pending resumed publication and authorized official verification.
