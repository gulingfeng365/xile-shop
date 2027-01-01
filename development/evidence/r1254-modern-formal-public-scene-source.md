# R1254 modern formal civilian current street projection — source-only

## Actual baseline and scope

Source-only audit of the 72 modules read from the current official `xile-world63-official` content/v2 after the R1254 long-walk update. No official actor/position records queried, no DB write, no alternate game runtime. This task concerns the modern signed national map only.

| Exact module | SHA-256 |
|---|---|
| world63-map296-entry.mjs | d099ed7ae54a5b9cb6d249f73eac88ce38618ef01382f53ef353829955e697e1 |
| world63-map296-runtime.mjs | bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562 |
| worker.js | d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b |
| pop-formal-local-scene-runtime.mjs | 568f2bc297ed72c471f320a2c0914d1baf818746b04bda90efb41f13267e414a |
| pop-formal-current-activity-scene-readout-runtime.mjs | 5384f46f7c1e33dfe539657a8944bb1b9ffdfcaa7006a28ee24eff19e2234386 |
| pop-formal-motion-encounter-runtime.mjs | cc510c9380202d7c427d90457927dede2185c70f4dbc49d3180b508525c40c1b |
| xlrt-observed-host.mjs | 518bd0b915e5e5ef5bc6ce6332731aa28455aee77246dd9d4abddb696dcc91d8 |

Current modern pin `xl-map-02-05f56dbbb7a3b6f9ac5af2f9`, frame `XL-KM-SE-1`, 24 units/metre, manifest SHA `306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27`. The helper checks the actual owner-provided view pin, not this hardcoded historical value.

## Why reuse stops at the present read boundary

* Native modern runtime `yY` (UTF-16 2033600+) binds authenticated owner/record/ground pose and current signed map. `DY({env,context,body,owner,view,original,recheck})` uses that existing private call shape. This is the real modern scene join seam; it is not a second authority.
* The current `readStreetRoster` at 2035671–2045058 builds door pairs from the signed map, checks anonymous national admission, explicitly excludes already materialized members and existing CIDs, and returns `source:'street-resident-v1',formalPresence:false`. Modern game leaf `city2d-rebuild-game.js` at 8249 explicitly accepts only that nonformal roster. Neither roster nor model activity is evidence of resident location.
* The deployed original public local scene a6 uses `j2(...compiledStaticMapRevision)` and the original `society_presence` visual viewport; the actual x1 public path has no materialized position reader. Its final DTO filters to `positionAuthority==='model-visual-only'&&!formalPresence` (1229491+). The current activity wrapper provides only a recent authenticated identity heartbeat count and original verified motion location count (not modern rendering), not a position feed.
* The current modern runtime's only `world63_formal_motion_heads` join (2118799) explicitly selects a **player** subject. The current original motion owner reads original topology by exact old signed scope, and the observed host is protected single-target. It cannot authorize arbitrary public render output. Historical materialization, role assignment and a coordinate matching by accident do not prove a current modern public presence.
* #1727 (d880c6b71…) supplies the original private public-render contract, including exact materialized identity/head/immutable receipt/2-second freshness and per-observer HMAC alias. #1730 (c56c53d…) validates a committed compact routine grant but its original #1640 owner remains a separate prerequisite. #2391 is merged source only, default-null private advisory with no legal current consumer; radius proof is not public display authority. #1492/#1420 are source candidates, not a production activation. This companion neither replaces #1727's original owner nor mounts #2391.

## Smallest current modern private adapter

`createModernFormalPublicSceneRead` takes the **existing native owner** private call shape (env/context/owner/view/recheck), binds the exact existing DB and view object, and preserves its signed map pin, UID/CID/generation/epoch/release/sequence and current point. This candidate is **not mounted**; owner-enablement defaults false and no provider defaults to a query. No browser identity, room, actor or coordinate selector; no route, binding, migration, mutation, position write or new authority.

To mount after specific approval, the original host supplies:

1. Existing **non-test public render** authorization for the exact authenticated native viewer, current scope, district, signed pin, world version, release, operation, expiry and grant revision. Existing QA, single-target, original private advisory, qualification or anonymous plan grants do not qualify.
2. One bounded, verified, read-only current owner snapshot, maximum 12 candidates within 1500 modern units. Each must have the original actual materialized identity and current immutable committed motion receipt as in #1727, and **the native current-scene owner's own already committed new-map receipt** binding that exact original receipt ID/hash/sequence/topology, current generation/epoch/world version and signed native pin. The latter must also attest current public street and dynamic clearance; a legacy x/y conversion or map point, generated household/activity anchor or generic admission cannot satisfy it. No native current source for generated NPCs is present in the observed deployed modules. #1730 compact actual-grant support intentionally excluded here until separately proven and approved.
3. Independent final same-snapshot `confirm` from those original owners. It verifies exact native viewer pose/sequence and still-active grant, original identity/current head+receipt, current native receipt, active release, current street/dynamic proof, all on the same bound DB and view. Returns the actual fresh viewer shape produced by the native owner, current grant and full current matching proof rows; no permissive callback/count. Revoke, move, route/pin/epoch/view/owner change, missing/expired receipt, wrong subject or oversized/duplicate candidate fails closed.
4. Only after (1–3) exist, mount from the existing private native caller, with separate explicitly approved public route and modern renderer consuming `formal-public-native-scene-v1`. Do not add it into model roster/old route or use its coordinates for collision, attack, attendance, interaction, navigation, residence or purchases. Render only current street scene; public shop floors need the actual native indoor lease + linked interior receipt owner, as #1727 requires, not exterior anchor reuse. Observer-specific HMAC alias uses the existing owner's secret; no global stable identifiers, original CIDs, UID, ordinal, private trajectory/history, address or receipt data leave this adapter.

Output is bounded current render-only DTO (alias, current modern x/y, walking/stationary), with formalPresence true **only when all evidence is valid**. Even then actualRendered/actualAttendance/actualPurchase remain unknown until actual separate official evidence. Unknown/missing authority must return unavailable, never zero or a fake scene. No generated identity, activity, NPC motion event or target address has been created by this change.

## Validation / acceptance

Node static syntax `--input-type=module --check` passed on the exact candidate. No game execution, SQL, official data read, HTTP route, deployment or actual resident presence/renderer acceptance. To remove this blocker, verify the original already-approved public scope and genuine native public current NPC receipt provider, independently review the adapter/renderer, mount in the single existing official owner, then use the official modern website to verify actual same-street display and receipt scope/expiry/privacy. Do not extend an old personal or QA grant. Rollback now is removing the unmounted source companion only; no production state changed.
