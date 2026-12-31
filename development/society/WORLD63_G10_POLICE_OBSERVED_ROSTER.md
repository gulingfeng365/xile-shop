# G10: observed fixed police roster, not ghost duty

## Actual issue and narrow correction

R838's exact public `city2d-routine.js` deliberately excluded sector 1 from the existing observed roster identity guard. Thus, given missing, empty or replaced crew evidence, the ordinary fixed police identity could still be rendered and answer as if on duty at the station, even though the patrol gate independently refused outside patrol. This is reproducible with the actual R838 map and loaded public assets. Do not interpret unknown coverage as a true vacancy or claim that a formal police officer was registered.

A known police role now uses the same strict fixed scene identity evidence in the existing observed/typed scene: exact fixed index, ID, name, firm, city's actual sector 1. A partial police public roster preserves each independently verified slot, distinguishes an explicit null **entry** from missing/invalid undefined evidence (neither is proof of a formal vacancy), and does not conjure the unverified slot. Other known officer(s) continue to render. Existing patrol and desk coverage additionally require the same exact identity; missing desk coverage cannot invent an outdoor patrol. Non-police conversion/guard semantics, known actual scheduled route, ordinary legacy no-observed-roster preview and internal untyped raw daybook are unchanged. This is the existing modeled public scene only, not a formal employment, attendance, authorities or attendance ledger.

Canonical Git source has previously extracted `sceneCompaniesFromCrew` to the shared routine. Actual R838 still has the identical two converter anchors in public `city2d-society.js` and four scene identity/coverage anchors in `city2d-routine.js`. The precise composer patches these existing deployed slots separately, not by copying a stale complete canonical file. Six isolated/occupation module bundles also contain the same three old routine gates and need coordinated synchronization: read-only exact four-anchor candidates each; unrelated module logic remains byte-for-byte. No server module runtime/owner activation has been claimed from the packed inverse alone.

## Actual independent native acceptance

Transport-line delegated execution used the actual R838 public assets, 89 actual public assets + one after alias, 90 ESM graph loads, exact old and patched routine and exact old/new society converter. The actual native evidence:

```json
{
  "nativeActualMap": true,
  "oldObservedGhost": true,
  "unknownHiddenNotVacancy": true,
  "explicitNullPreserved": true,
  "malformedIdentityHidden": true,
  "validPartialPeersPreserved": true,
  "oldUnobservedPreviewRetained": true,
  "actualKnownPatrolUnchanged": true,
  "coldRefreshSameKnownIdentity": true,
  "noUncoveredPatrol": true,
  "knownNationalCities": 63,
  "patrols": 63,
  "desk": 0,
  "productionWrites": 0
}
```

Here 63/63 are strictly existing modeled known fixed roster fixtures, not verified formal actual staff. The isolated actual-map test first reproduces the old ghost in the real Yunbu public station; new observed no-roster scene and nearby dialogue exclude it. Exact identity replacement, malformed name, explicit empty entry, missing hole, incomplete typed crew and verified peers; correct existing patrol with complete roster after cold map recreation; legitimate legacy preview and all 63 mapped known patrol values unchanged. Test result 1/1. No fabricated real identity/location, no production writes.

A separate local Node24.24.0 native test ran the exact published split converter and exact observed guard slices with actual public fixed resident identity; normal complete evidence byte-equal, partial still retains known peers, explicit null vs undefined, old true ghost -> new refusal, no-observed legacy unchanged. Full changed public JS both pass Node syntax check and deterministic exact inverse. No real user roster used.

## Release evidence, not deployment

```json
{
  "main": "02fb9363ab123d3e7640140debd9c8331e4cbf94df483667a91156bd9b683576",
  "assets": {
    "routine": "ee3615504bfc0cf39354a47b0b0fc4de22d06efb07b27989d104cbf838e2544f",
    "society": "6041725af6ad401a5a70ed0d28c5116f4e44b740f0fc7a9d96c58ff1eceed503",
    "city": "3073401a0656fccc715ce5930c16de8e3743417a38e6a13c75712305b09cd5b3",
    "shell": "b12c807158226e90b698bab84e571e0426d9c49075913c0a1da58c648350b3ea"
  },
  "mainInverse": true,
  "sourceAnchors": 6,
  "serverProof": {
    "pop-campus-vocational-runtime.mjs": {
      "before": "a87f4db475c8d9cf8f0b22da0c58edf95f797d6cf9ffc29588f85d1dc9deaf5b",
      "after": "f6f5d0b40dfacdc23553665e01f9e286f88895336380f58b33a2ddaf1266119c",
      "anchors": 4,
      "inverse": true
    },
    "pop-retail-pilot-runtime.mjs": {
      "before": "f317f47a10df5b6bb42f2e844ccc63c85b6102689635f36c213926beb101173f",
      "after": "b18b6a51a4d1ce310a055c9b2b347e8c692d4ed00b1068c839e0b97b2c040ae6",
      "anchors": 4,
      "inverse": true
    },
    "pop-service-pilot-runtime.mjs": {
      "before": "4818873e368021e40baf370934f36c59a70a49cec95c24ad32543f22a0cf6b4d",
      "after": "64f6511c47f620bfb0319d315b6a1c3a5bb7dad94252372e9f7fbaa9e1ad20b2",
      "anchors": 4,
      "inverse": true
    },
    "pop-catalog-staffing-runtime.mjs": {
      "before": "4b27037c729d6e0e8004ea8089eecd1b8ed90a4da76ef9ef0c12e3de83431e18",
      "after": "1e131468aa17557ed02124c56ea21c9d539afa96733f3579fd611d55c4de429a",
      "anchors": 4,
      "inverse": true
    },
    "pop-named-market-runtime.mjs": {
      "before": "0e01ddb3c339b3974d2b05589659b70c2894adb5491679a9697738874f2197b4",
      "after": "a9871ffafef5f69cd79628caaf12c00bb5367975ac1f0b636cc32e2df4752f3d",
      "anchors": 4,
      "inverse": true
    },
    "pop-pilot-runtime.mjs": {
      "before": "82b46042f445bd91e19b715b8090a9acb5fc88016063e537d47ff19d3dde57a4",
      "after": "8668006872b6c8a424b1986015826be0777fdda0562a61f67e77a5e9dc7136ac",
      "anchors": 4,
      "inverse": true
    }
  },
  "otherModulesUnchanged": 36,
  "bindingsChanged": 0,
  "staticMapChanged": 0
}
```

Actual active version `88c6ee35-0f3c-400b-9b9f-979779014c27`, parent main `1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d`, 43 modules. Independent main changes exactly two public behavior owners, existing city/shell cache chain; 36 remaining modules untouched even if all six coordinated server candidate patches are adopted. Exact current parent required, all reverse complete original bytes, no map geometry/bindings/permissions. Do not activate while publishing paused; future integrated module owners must run their affected regressions and actual official dedicated-account QA under existing authorization.

Reproducible canonical native:
```sh
CITY_NATIONAL=1 node --test tools/city2d-police-observed-roster.test.mjs
```
Actual packed public test: only obtain currently authorized main from existing trusted release tooling and derive limited public fixture via `extractPoliceRosterFixture(main,exactParent)` in the composer; no production workforce or account data. Then:
```sh
node tools/test-world63-g10-police-observed-roster-packed.mjs /path/to/fixture.json
```
`runPoliceObservedRosterRegression` is separately exportable for exact current public map ESM graphs: before/after actual routine and respective converter from `extractPoliceRosterConverter` with existing public `jobs.resident`. This allows verification without any live account, API or actual production write.
