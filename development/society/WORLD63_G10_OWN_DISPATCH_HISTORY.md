# G10 same-call prior dispatch after legitimate reassignment

## Confirmed defect

The existing named police owner already persists the prior dispatch in `call.dispatchHistory` when an interrupted/expired active assignment is taken over. But the authenticated caller's phone sees only the new review receipt after refresh, losing all previously visible dispatch/departure/interruption milestones despite those still being stored. This was reproduced using the exact original published owner with actual native SQLite: caller report, duty officer claim/dispatch, synthetic station-street departure via existing operation, explicit interruption, second legitimate same-city officer claims the same numbered call; historical row exists but caller projection omits it.

## Scope

Only the authenticated caller's current **same identity/generation numbered street call** can receive up to five valid stored terminal summaries. Strict time ordering and existing dispatch lease bounds; exact old actor scope shape required but no actor IDs, CID, location, position, departure coordinates, trajectory, internal data or receipts are emitted. Prior terminal milestones only, never a new current assignment; current status/stages unchanged. No modification, reconstruction or extra persistence of old records, no formal writes, role changes, movement authority or dispatch permissions. Existing history cap is kept. The original cached phone still accepts the unchanged current status and ignores the optional history; new phone whitelists only terminal stages and renders a separate prior-history section, clearing on role/dialog changes.

## Actual isolated regression

Native Node24.24.0 SQLite actual exact named owner before/after: actual six synthetic operations call→claim→dispatch→depart→interrupt→same-case takeover. Old prior history missing after takeover; new prior interruption/departure timestamps intact and separate from current claim/new dispatch. Old stored row includes private scope/departure but output excludes it; other authorized and ordinary roles and previous generation get no caller history. Malformed/future/nonterminal/oversized history is filtered/bounded to five; old cached phone compatible, new client strips arbitrary internal fields. Reading cannot change fixture state or receipts.

Real Chromium158.0.8127.0 390×844, original patched public phone + local HTTP + actual named owner in SQLite, three separate synthetic roles, exact six actions (including existing game dispatch and departure verification given synthetic fixture location+clock; no real movement claimed). Caller initially sees interrupted current record, second officer claims same number, caller refresh shows both new review and separate prior departure/interruption record, officer has no caller-history display. Zero JS errors. These are isolated synthetic game records and not official events, actual road movement or the complete production authentication/receipt bridge. No live site/account/database writes or deployment.

## Pinned reversible candidate

```json
{
  "sha": "1feb27beb88cd1f2e2406007e7214c1f55acc11a7673807fce26db87e6336dc5",
  "assets": {
    "pocket": "67859c0bfce8ce021ec8e8e99a5401b39cd45f6da4e047d2673d47182b2b5264",
    "city": "eec4af48d89074b2a6d9557538622b5e19067fd4cd11a72b93d000c3b9abcf0d",
    "shell": "a7b7935e5865c52cc35fe2e701677a3182dbee77e8d8449539e000688e153aa9"
  },
  "owner": "ace821fa9c40214ee38213ff6b7da5cd55f6b09ef45f1ab3710ede931b7af7ee",
  "inverse": true,
  "serverChanges": 3,
  "phoneChanges": 6,
  "bindingsChanged": 0,
  "staticMapChanged": 0,
  "fixtureProof": {
    "legalSha": "fcf310ac7883a54061c31f13c40b2f241f254cbcd1491f06bf7ec7e364f7c58a",
    "pocketSha": "0ed40cfc4bc7be31a7e137c59a66a512bce2f1c36bccc826d86eb3627d10c54a"
  },
  "deployment": "6091cf53-673b-4a1b-af87-7585aac29a79"
}
```

Actual active version 88c6ee35-0f3c-400b-9b9f-979779014c27, main 1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d. Three named owner and six public phone anchors + existing two cache references; reverse all bytes. Zero static map/bindings changes. Exact canonical source anchors commute with #1343 and #1347; either order yields identical combined source. No dependency between these proposals. Use `extractDispatchHistoryFixture(main,exactParent)` through trusted existing release tooling for the limited exact-source/public-phone fixture; no whole Worker or real user records are needed. Run:

```sh
node tools/test-world63-g10-dispatch-history.mjs /path/to/fixture.json
CHROMIUM_PATH=/path/to/authorized/chromium node tools/test-world63-g10-dispatch-history.mjs /path/to/fixture.json
```

Publication remains paused. Future official QA needs separately authorized dedicated caller and actual legitimate on-duty officers, not invented formal data. #29/#32.
