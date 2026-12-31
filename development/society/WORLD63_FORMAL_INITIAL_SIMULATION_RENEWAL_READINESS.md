# Private existing-scope renewal readiness (R837)

This independently reusable diagnostic joins the established job, partition, wave, durable outcome and three revocation sources in one read-only SELECT. It is not the renewal owner, approval, signer, migration or a public route. No raw job/role/receipt IDs, credentials or manifest are emitted. A present renewal journal is not accepted from object counts; defer to the exact reviewed owner. Unknown/unsettled/blocked or mismatched historical counts never authorize replay. `#1053` remains the original source-only renewal candidate: canonical current control blob is exactly its original parent, but current deployed module differs from the old replacement predecessor. Therefore do not deploy its old runtime, do not renew the completed first 600,000 scope, do not reissue source or alter reserve, and do not mistake historical initialization for current live NPC activity. Future expansion requires separately approved exact new scope and current dependency/build/Workerd verification. No new production schema or shared入口 is mounted.

Actual R837 current exact read projection and 18 pure code regression checks are below. Tests executed actual JavaScript source in V8; not Node native, SQLite or Workerd. The actual D1 query was independently executed read-only against the established formal schema. Local environment was unavailable for Node/Workerd replay; preserve that distinction. Node test fixture is saved for normal future execution.

```json
{
  "version": "b4d0f67f-f4ed-47a2-ab1b-156af42959aa",
  "percentage": 100,
  "deployment": "ac51a1e9-66d2-4ec3-81c7-f7a91a2b8ce6",
  "mainSha": "de316d149399d256de07c7e08cf50a38789c7f5cdbdb256aa9cb7ad61f7cf7b2",
  "activeInitializationRuntime": [
    {
      "name": "pop-formal-initial-simulation-runtime.mjs",
      "sha": "fcd141a0ecdd979f250f8b11cf793ce9f68b2424cd6a3793ade5710e4d4b7970",
      "bytes": 195344
    }
  ],
  "currentCanonicalControlBlob": "6956881f20bbd4053fc875c2890f764de7bb8f82",
  "original1053ParentControlBlob": "6956881f20bbd4053fc875c2890f764de7bb8f82",
  "original1053CandidateRuntime": "df8122ef49cd13f40c01489b13a3c17fb29c568206782e424fc5a3653605b1ef",
  "original1053Replaces": "7d46255b98be565730310adf08a8d7f33d73037ac17bf6275e4b10edcb148528",
  "original1053Status": "open, source candidate only, not replaced by an equivalent formal renewal",
  "actualReadProjection": {
    "ok": true,
    "code": "existing-scope-complete-no-renewal",
    "stats": {
      "approved": 600000,
      "partitions": 1322,
      "initializedHistorical": 599999,
      "canonicalOverlayReserved": 1,
      "coveredHistorical": 600000,
      "durableHistorical": 600000,
      "waves": 442,
      "durableWaves": 442,
      "blockedWaves": 0,
      "unsettledWaves": 0
    },
    "scopeExpired": true,
    "readOnly": true,
    "authorizationGranted": false,
    "countsAreHistoricalNotCurrentActive": true,
    "mayIssueRenewal": false,
    "mayWrite": false,
    "productionWrites": 0
  },
  "readMeta": {
    "rowsRead": 6420,
    "rowsWritten": 0,
    "changes": 0
  },
  "actualSchemaNoRenewalOrTerminal": true,
  "tests": {
    "pass": true,
    "tests": [
      "complete old 600k does not renew",
      "active completed not renewable",
      "expired incomplete requires separate approval",
      "unexpired incomplete belongs existing owner",
      "revoked stops",
      "unsettled wave quarantined",
      "blocked wave quarantined",
      "unconfirmed receipt count quarantined",
      "foreign scope denied",
      "bad counts fail",
      "partial renewal schema denies",
      "installed journal delegated not assumed",
      "multiple jobs need owner selection",
      "no jobs",
      "unexpected private field rejected",
      "private capability rejects no DB query",
      "authorized exact SELECT one call",
      "DB error denies"
    ],
    "count": 18,
    "execution": "actual JavaScript source in V8 tool, live read-only D1 SQL tested independently; not Node SQLite/Workerd"
  },
  "productionWrites": 0,
  "actualNodeNative": false,
  "actualWorkerd": false,
  "productionDeployment": false
}
```
