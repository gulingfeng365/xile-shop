# R797 → #1206 static geometry / motion release wiring (source candidate only)

## Status and boundary

This is a default-closed companion to #1207 and #1206, **not** a migration, deployment, player move, grant, or official acceptance. Physical source owner remains the existing formal scene/movement owner. No new player identity, generated admission, authorization, clock, money, parking space, NPC, or business transaction. The shared Worker remains untouched in Git; the exact single parking CAS source bridge and packed composer are supplied separately for the sole release integrator/06-group coordination.

Verified R797 active version `261978f8-07f0-49a1-a25f-e3ca23f9e348`, deployment `be13a05e-4138-4693-bbb7-be38f0532580`. Original closure and #1206 40-site closure respectively:

- `a02a62d0f473275e79e419c174964cffbde1b755cc30ab21e37b527dff2b7b1a`
- `39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c`

Both digests depend on the exact public #1206 66-asset manifest and dynamic shard index. 36-part packed inverse is byte-exact for both stages, each changes four modules only; other 32 modules preserved. The #1193 private household projection filter remains unchanged. `tools/world63-static-motion-wiring-compose.mjs` takes exact parts and reviewed source texts (`reanchor, adapter, oldMotion, newMotion, oldGateway, newGateway`); the old texts are from `183350ac2568210441c50d439ae8d31ea8e1cd5d`. Any pin drift must stop and be re-reviewed.

```json
{
  "stable": true,
  "old": {
    "sourceOnly": true,
    "defaultOff": true,
    "stage": "old",
    "staticMapRevision": "a02a62d0f473275e79e419c174964cffbde1b755cc30ab21e37b527dff2b7b1a",
    "parent": {
      "revision": "a02a62d0f473275e79e419c174964cffbde1b755cc30ab21e37b527dff2b7b1a",
      "main": "c8048762bb51d2e6df1b4b24d6c54a3be9e660f3ab6b407f45cbf0c7591653b8",
      "scene": "5715b38922dab82f2e61c9579ccdab21ec47c655aea6134021692647fea93748",
      "motion": "4746f1ff240592f00a2d818ad584ca44727923d908251f1bd464fd3b0cd0962f",
      "parking": "71a80339b8b09545f008c654c85b8f800f2f0aa7f1187fd96ad0000170a665aa"
    },
    "after": {
      "scene": "12c5d9181bff64e39b9bb446e7fd65a97a90cae10343b713f80ba4807eadb71e",
      "motion": "6e53d8bf24866563d46c088a53b0e945e6cc97415656931cb869ca686d3d91e3",
      "parking": "7bac5b3da17a6b20a2059d08c486877d764e86d6cebace0673872344e8bc75c2",
      "main": "551fed3ddcf2d02f5e72a20b06c13218c52c1b89748b1417dde0e5332b9936cd"
    },
    "changed": 4,
    "inverse": true,
    "untouchedModules": 32
  },
  "next": {
    "sourceOnly": true,
    "defaultOff": true,
    "stage": "next",
    "staticMapRevision": "39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c",
    "parent": {
      "revision": "39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c",
      "main": "7f04f8ec818208ec385e4e872e99f79428d216d73d98604763194ed7d542222e",
      "scene": "0210e8a40712bdd3a3a388cc4d9faf09918ff2300c3ac9d4dedf5100888f8570",
      "motion": "4746f1ff240592f00a2d818ad584ca44727923d908251f1bd464fd3b0cd0962f",
      "parking": "f8a1ad134af69cf6386d0668ae637c16f19d9997a446fd9bd1089bb60fa8d060"
    },
    "after": {
      "scene": "6e8dde998c6f850ebb86f324401a71234e520fa7efec6a311c5d6c2253282ae0",
      "motion": "6e53d8bf24866563d46c088a53b0e945e6cc97415656931cb869ca686d3d91e3",
      "parking": "a142de72d9e815dacc72e6b504a31a1ff2a5bb74c9feee2efd18f294a6a0b685",
      "main": "8da0697744f2f4bbadeda7fc85cac98c8463c17c21aeae895ee982b1532bac0b"
    },
    "changed": 4,
    "inverse": true,
    "untouchedModules": 32
  },
  "geometry": "7f04f8ec818208ec385e4e872e99f79428d216d73d98604763194ed7d542222e",
  "privacyBoth": [
    true,
    true
  ]
}
```

Native Workerd D1 test `world63-static-motion-wiring-native.test.mjs` uses exact transformed modules, not mock permission logic. 2/2 pass, approximately 11.6 seconds, synthetic fixtures only, no production writes/browser. Proof of old/new map legal points used the **public synthetic geometry fixture**, not any actual NPC or player position: #1206 road-653135384 building inside is old-legal/new-illegal, its door and approach legal in both. Existing player starts at synthetic approach; existing generated NPC starts at synthetic inside. This verifies legal no-motion reanchor and historical NPC defer without issuing motion permission. It also tests original same-version hold, approved fresh current direction, rollback, unchanged balance/vehicle on rejected stale proof, current parking fence and inability of stale fence to survive transition, and one same-hash raw geometry refresh. No actual head's old/new legality has been checked.

Exact DDL proposal hash (ordered JSON statements): `5ce9b9e54664809fee941d7d8f6b27a4cd8b2935c54e2c5be44bd261a461d452`. Exact before-activation inverse hash: `81db173324801c730590f116063cee1ec4e5130ed05e0922b628c765cb6a93c7`. Original SQLite motion guard/apply SHA256: `ef8b7b069a011133400c347e80f9cc62ef6c7f57accacce8a24a908d89553013` / `04beec1bde3915ffe82d62aae522c1224102cc2a69b7b8fad1699945b381ce2b`. The #1207 DDL hash has changed: rule for revision >1 now admits a verified raw geometry-fence change with identical canonical topology hash; revision1 still requires different prior/new hash. Same hash without altered raw fence is rejected. Exact preactivation inverse is unchanged.

## Aggregate-only actual owner preflight (not executed in production)

Parent's existing read-only aggregate at the original baseline found two current legacy motion heads: 1 player, 1 generated-NPC, no active transits or parking-foot-heads. Neither actual position was accessed by this branch. `world63-static-motion-preflight-owner.mjs` exports `summarizeStaticMotionTransitionReadiness` and a private Symbol for an existing trusted owner process. It requires both exact compiled map module objects, actual existing `readAuthority`, the same protected DB and the expected bounded count. It reads exact current head+immutable prior receipt internally and validates old owner context, classifies blocker and pedestrian geometry against both maps, reports aggregates and repeats the same snapshot check. It rejects count drift, stale frames and missing authorities. Raw location, actor ID, CID, proof data or any database row must **never leave** this trusted process. It is not an HTTP handler; do not register a general endpoint. Optional existing generated movement grant reader must prove exact active identity, epoch/range/C38/manifest/revocation/scope and expiry; absent reader/tables or disabled #992 is not verified. No new grant. Result says writes:0 and authorizesAnyMotion:false.

The existing Cloudflare connector forbids dynamic code generation, and no currently verified protected owner entry can load both exact scene modules. Do not export private coordinates to the terminal/model or create an undisclosed endpoint. Root may use a legitimately authorized owner process, or separately approve a tightly bounded temporary owner-only read-only harness compiled with both exact maps, default-off, no broader permissions, self-closing after the single aggregate. If unavailable, preflight is blocked. Synthetic test already confirms one old/new legal player, one old-legal/new-illegal generated fixture, both exact prior receipts and legacy hash, absent grant, no private values in output, no authorization and count/capability failures. A **real** old-legal/new-illegal or unknown for either head blocks the 40-site promotion. No one moves/deletes a character to admit a map. Correct the conflicting geometry (legitimate owner-only determination without exposing positions), remove the corresponding site, regenerate the closure and candidate pins, and re-test preflight. Do not infer the actual conflict from this synthetic fixture. Stats owner's independent 640+640 occupied-ground preflight remains separate and required.

## Production sequence requires explicit exact approval

1. Sole release integrator re-pins all parts and both closure digests, verifies current release lease, schema guard/apply exact hashes, protected read-only head/geometry aggregates, and the independent occupied-ground check. Confirm exact head inputs unchanged, no unresolved legality/unknown, no affected transit or parking. Do not read or reveal individual head values. Confirm available D1 backup, old Worker artifact/settings, scope, and exact inverse. Neither #1206 nor #1207 is authorization to perform production migration.
2. Prepare compatible **old-map** wiring with active flag absent (exact old geometry; unchanged formal v1 behavior, no new authority). Required shared source/packed integration must preserve current owner, existing #992 and #1183 checks, pricing, CAS and old immutable receipts. Install only the pinned reviewed DDL under separate approval; marker empty keeps all legacy action predicates, adds a pending-marker fence to prevent races when activation happens. Existing legacy worker motion writes after marker activation are rejected by SQL; therefore do not activate until the precise compiled owner is ready. No production DDL was applied here.
3. Under explicitly approved maintenance/release window, stage **new-map** 40-site candidate plus exact matching 5 server geometry consumers and frontend map/cache chain from #1206, all pinned together with reviewed 4 wiring modules. Do not create partial mixed map dependencies. In the actual owner verify dynamic geometry/raw fence and current epoch/pin, exact approved release digest, DDL and both trusted preflights once. Commit static marker only with native CAS on verified raw dynamic snapshot and exact release proof; set explicit `WORLD63_STATIC_MOTION_ACTIVE=owner-approved-static-motion-v2`; existing formal encounter authorization still needs its exact scope hash set by the original authorizer for existing allowed roles, not by this patch. Until both match, physical formal writes fail closed. This is a time-limited supervised transition, not normal play. Avoid prolonged suspension; if any gate cannot be paired with the new version, immediately abort and use the reviewed rollback.
4. Existing authorized current player head, no stale role/incident/transport, can use original gated `start` to append **one** zero-displacement reanchor receipt at the actual verified present site, with exact prior receipt/head CAS and current geometry legality. No configured teleport anchor replacement. After success legitimate normal steps work; old receipt is historical and not an authorization for new motion. Retry consumes no second receipt. Generated NPC legacy head remains queryable as historical-only, hidden as current authoritative presence. New generated motion is suspended; no new privilege. Future movement requires existing independently authorized #992 owner with verified C38, range, manifest, revocations, original grant/scope, and separate legitimate current-position reanchor implementation. Never delete or replace head/NPC for release. 
5. Verify official exact Worker and map closure, read-only aggregate of heads/current proof/rejected stale records, legitimate original authorized low-permission test-account path only within its scope and separate approval where actual state would be written. Preserve old arrival/parking receipts. No staged/isolated assertion is website acceptance.
6. If not activated, inverse DDL and restore old actual artifact/settings using exact rollback only if no marker/intent and current state still verified. Once activated, do **not** erase schema or receipts, and do not deploy old unguarded runtime. Under original owner authorization, append a **new** verified revision for old static closure with actual current dynamic geometry and same strict preflights, deploy old-map **compatible wired** artifact and re-anchor only valid current authorized player via original flow. Guard remains. Fail closed for positions no longer legal. No bulk rewriting player or generated heads.

## Dynamic geometry changes after a revision exists

This candidate allows the current geometry owner to *describe* a next marker after an actual separately approved geometry commit. Current owner scope and physically verified committed snapshot must authorize the exact transition, including release evidence, prior topology, prior marker revision and latest raw works/development/fronts fence. If the raw serialization changes but canonical content/hash does not, a higher revision with the same hash is legitimate **only** when the new raw committed fence differs. Every previous internal parking proof is fenced by marker revision and raw geometry, not just hash. First activation and a different static closure still require exact digest and approved release. The source does not add a production automatic grant or standalone user endpoint. The 40-site approval does not authorize future geometry amendments, automatic marker writes or the generated motion owner. With no existing legitimate owner receipt/scope/approval, movement remains blocked after an actual dynamic geometry change until owner validates and approves the exact next marker (or performs authorized rollback). Before enabling the initial marker, integrate and verify the designated original owner's post-commit event if ongoing geometry mutation is permitted; otherwise document/fence the closed path rather than surprise lockout. Normal existing business write permissions, clocks and price/ledger rules unchanged. 

The single shared source patch calls the new existing parking authority context fence at the same transaction point, not additional balance or asset operations. Exact packed path preserves `vehicleParkingAction`; all current `park/footStep/startArrivalFoot/preparePickup/depart` local proofs include release check at CAS. No write is authorized merely by this code.
