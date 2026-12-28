# #1316 nationwide life official host (release candidate; disabled by default)

Baseline: feature/pop-household-day-continuity at 79767f5394c1d64939ad17af81202a39cef624ec, v17. This patch does not change the original model, opening data, identity crosswalk, real economy, occupation or player save. The public view is aggregate-only and marks modelOnly=true, formal=false, actualAssignment=false. Private named household RPC retains the original guarded model family contract; model slot/ordinal is not a canonical player or NPC identity.

## Storage and official deployment gates
- R859 official worker settings: no R2 binding, existing WORLD_CLOCK service and XILE_DB. R2 API returned 403 Cloudflare 10042 (R2 not enabled). The separate life owner worker is not present.
- Preferred: two explicitly approved R2 buckets (inputs immutable, archive mutable checkpoints), exact source root, existing WORLD_CLOCK and XILE_DB read access. Original owner conditional puts and sealed pointer semantics are retained.
- Fallback only if separately authorized: MODEL_LIFE_DB dedicated D1, explicit WORLD63_NATIONAL_LIFE_D1_ARCHIVE=owner-approved-model-d1-archive-v1, schema world63-national-life-d1-candidate.sql. No DDL executed by runtime. Physical DB UUID must be separate from formal player/NPC, wallet, population and existing pilot DBs. Source archive only reads by root-scoped keys; import writes immutable chunk content; conditional manifest CAS only publishes verified bytes. D1 fallback uses 256 KiB chunks under the row limit and a monotonic host pointer. No cleanup permitted by this candidate; interrupted writes may leave harmless unreferenced immutable chunks.
- API /api/world63/national-life-summary mounted on separate Worker only. Default disabled response 503; only GET, no parameters, no individual lookups/actions. Main owner may add a separately reviewed service routing mount, not direct arbitrary public archive read.
- Scheduled owner only if original existing rollout gates and WORLD63_NATIONAL_LIFE_PROGRESS=owner-approved-model-day-v1 plus WORLD63_NATIONAL_LIFE_SCHEDULED=owner-approved-model-batches-v1. Aggregate view separately requires WORLD63_NATIONAL_LIFE_VIEW=owner-approved-model-aggregate-v1. Input root exact. Never client-supplied time; original committed clock and epoch contract, 296 district closure, bounded batch and CAS remain unchanged. No new schedule, data migration, binding or publish performed by this patch.
- Import with importNationalLifeInput from authorized operator only; verify full catalogue SHA against externally pinned root/kernel and all 296 source hashes and ordinal ranges, upload original input documents by content address, catalogue last, exact replays. Original simulation then advances via original owner; no per-person DB row generation. No synthetic fixture receipt is treated as an existing production checkpoint or an actual employment/currency record.

## Build and proof
```sh
CITY_NATIONAL=1 ESBUILD_MODULE=/path/to/esbuild node development/society/world63-national-life-build.mjs /new/build
CITY_NATIONAL=1 ESBUILD_MODULE=/path/to/esbuild node development/society/world63-national-life-official-build.mjs /new/build
node --test development/society/world63-national-life-d1-archive.test.mjs
CITY_NATIONAL=1 ESBUILD_MODULE=/path/to/esbuild MINIFLARE_PACKAGE=/path/to/miniflare/dist/src/index.js NATIONAL_LIFE_BUILD=/new/build node --test development/society/world63-national-life-official-workerd.test.mjs
```
The new sidecar links the original already-built national-life.mjs externally, without changing its bytes/hash. Rebuilt with esbuild 0.28.2: root a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5, original module SHA 33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1, sidecar f308d1566213c1c9fef33c1dd968b82d52bfd49aa2e7e75da124ac8ae4a1d9ae. This is a different compilation artifact from previously tested 19cd1a0a v17 root e9bd2112…; do not represent old tests as exact new hash. Prior #1316 30-day Workerd evidence is model source history, not production.

Actual 296 source documents: 24,660,967 bytes, largest 255,484 bytes. Actual isolated day-1 full original model 296 district checkpoints, 37 group seals, nationwide close:
- checkpoint bytes 125,346,072; largest checkpoint 10,513,129 bytes; all retained day objects 155,035,132 bytes including streets/reports/group/close.
- archive 630 GET, 928 PUT attempts; inputs 296 GET.
- 30 model days at day-1 rate ~4.65 GB, 60 days ~9.30 GB, plus immutable sources and mutable pointer; real day sizes vary, no retention cleanup automatically enabled.
- R2 is a much better fit than D1 long history; D1 maximum single checkpoint spans ~41 chunks. Initial 30-day archive potentially fits R2 free 10GB-month allowance, but cost depends on model clock pace, storage retention and continued usage. Do not interpret this as an authorization to subscribe.
- Native SQLite actual adapter test 3/3: large binary chunk read/restart, replacement CAS, two stale writers exactly one wins, corrupted or missing chunks, gate revocation, read-only contract and invalid key/digest fail closed.

Next: site owner approves exact resource subscription/bindings, physically confirms source roots and existing clock, verifies model-specific first epoch, imports verified immutable inputs and runs authoritative committed-clock progression; an independently approved C38 identity/action bridge uses own records. No need to delete old game saves merely to mount this model.


## Final candidate execution evidence (source-only)

- Real isolated original model day 1 and day 2 all 296 districts, 37 group seals/day and national closure. Day 1 aggregate matches prior v17 exactly: population 25,000,000, households 13,227,834, employed 11,791,445, worked 10,106,196, earned 234,588,816, spent 320,352,939. Day 2 matches prior v17 exactly: employedNow 12,441,804, worked 10,667,633, earned 207,018,390, spent 261,717,959, hungry 0. Exact hashes differ because root/kernel differs, not disguised as old seals. Day 2 bytes 160,241,833, max checkpoint 12,076,127 bytes; incremental 1,262 archive GET, 928 PUT, 296 source GET. See world63-national-life-official-host-proof.json.
- Actual original Miniflare 4.20260730.0 Workerd D1 test 1/1 passed, full 297 objects verified by SHA on R2 Workerd test 1/1 and idempotent replay, native import interruption/replay/tamper 1/1, actual Workerd real day-1 sealed aggregate with committed-clock SQL head and R2 1/1 and tampered seal returned 503. Workerd data stores and clock are isolated fixture only.
- Input pack audited recursively for private identity/credential field names; only original modeled geography, anonymous income quotas/ranks; no uid/cid, account names, password, secrets, session, email, phone or bank account keys. No actual player records or private household credentials provided. 297 exact object names/byte lengths/SHA and 20 module SHA listed in world63-national-life-official-input-manifest.json. Generated artifacts do not need to be committed as duplicate datasets.

### Rebuild and import without overwrite

```sh
ESBUILD_MODULE=/path/to/esbuild node development/society/world63-national-life-official-import-build.mjs /new/build /new/input-package
MINIFLARE_PACKAGE=/path/to/miniflare/dist/src/index.js NATIONAL_LIFE_INPUT_PACKAGE=/new/input-package node --test development/society/world63-national-life-official-import-workerd.test.mjs
NATIONAL_LIFE_BUILD=/new/build node --test development/society/world63-national-life-official-import.test.mjs
```

Temporary importer has 20 ES modules, 5,805,065 bytes JavaScript; source bytes 24,737,413 inclusive catalogue. Deploy only as a separate temporary owner, workers.dev disabled, no public route, no XILE_DB or formal bindings, exactly one approved new dedicated R2 namespace bound as WORLD63_NATIONAL_LIFE_INPUTS and two plain-text pins: WORLD63_NATIONAL_LIFE_SOURCE=<exact manifest root>, WORLD63_NATIONAL_LIFE_IMPORT=owner-approved-original-source-v1. Default no operation; invoke a one-shot explicitly authorized scheduled execution only. HTTP fetch always 404. Each PUT uses native R2 onlyIf etagDoesNotMatch *, then exact GET SHA, catalogue last, original matching objects reused and conflicting bytes rejected. No API REST overwrite; can re-run after interruption only under same root. After receipt confirms 296/25M and catalogue SHA, disable/remove only importer trigger/gate; no bucket delete or mutation. The real owner uses read-only input binding, archive binding, and existing physical clock/DB reference. R859 official WORLD_CLOCK points to xile-local-transit-scope/production; exact same XILE_DB physical identity must be verified by root and only read by owner clock contract. No additional formal data or write authority. Keep primary official Worker existing bindings and other owners unchanged; a separate explicit same-origin routing mount may proxy aggregate GET to dedicated owner service. Model still not a formal person entitlement.

```sh
MINIFLARE_PACKAGE=/path/to/miniflare/dist/src/index.js NATIONAL_LIFE_BUILD=/new/build NATIONAL_LIFE_SEALED_FIXTURE=/isolated/full-day-object-bodies node --test development/society/world63-national-life-official-live-summary.test.mjs
```

For full-day measurement/fixture, package retains no actual private data; original generated model artifacts and exact logic are reproducible from pinned source. Candidate archive package: xile-national-life-v17-original-input-host-candidate.zip, 4,699,744 bytes, sha256 8f1471dfa07194a9e5512443e86b75ccc674682f3e960fc59b3ea2a1baee98e1. Production release and R2 subscription remain root-owned; code and tests alone are not live activation.

## Final independent server continuation (no browser or automatic trigger creation)

Final sidecar SHA b7d04a3e4e3178b557d2ccd942c19de62dbd278cf983c3e11ede0024e60df21b; unchanged original core SHA 33373dd3… and exact input/importer package. Supersedes f308d156… host only. Final recoverable package ZIP SHA 65dda3ca50944ef05633177ea1973042f3e140cb1eca53dc54b1f068cfcd10ba, 4,700,733 bytes.

- Existing authorized server `scheduled` does a *real* bounded calculation (max 12 districts / 2.5M residents / large district yield); no client date, wall clock, browser or synthetic game-clock mutation. Physical elapsed source is the existing committed `processedWorldMs` relative to immutable formal `epochAt`; calendar display anchor is not consulted. Exact `WORLD63_NATIONAL_LIFE_EPOCH_ID` and decimal `WORLD63_NATIONAL_LIFE_EPOCH_AT` must match the formal initial receipt; check monotonic worldVersion/clockRevision/processed cursor; reject same-worldVersion jump, backwards cursor or changed epoch. Original per-step clock read/lag guard and original CAS continue to hold.
- Fresh empty archive defaults to at most one elapsed day backlog; `WORLD63_NATIONAL_LIFE_INITIAL_BACKLOG_DAYS` explicit approved decimal 1..366 may admit a known initial catch-up range. A larger/adjusted epoch or elapsed history must first be verified and a separate migration decision made; never silently settle years on clock/epoch reinterpretation.
- Model-only R2/D1 lease object in same root/epoch namespace, conditional CAS create/replace, cross-isolate mutual exclusion, no direct delete; wall time only bounds 16-minute stale recovery. Before every original model write verify lease still owned and expiry not elapsed; original immutable checkpoint CAS and cursor CAS remain authoritative. Native two independent contenders, revocation and expiry passed; genuine Workerd concurrent incoming requests either busy or serialized, only non-overlapping offset progress accepted. Same committed version jump rejected; version increment allowed resume without duplicate writes. The actual isolated D1 world-head fixture remained one unchanged epoch receipt.
- Optional queue triggered continuation requires `WORLD63_NATIONAL_LIFE_QUEUE=owner-approved-model-continuation-v1` and explicitly authorized dedicated queue binding `NATIONAL_LIFE_CONTINUATION_QUEUE`. No incoming message can supply time/day, only exact kind sentinel. At most one real calculation per queue batch; enqueue next only after actual district/day closure, stop on current, pause or unavailable clock, bounded contention retry at most 3 attempts without status polling. The first kickoff can come from approved actual committed-day/clock event or one-shot authorized schedule. No queue is provisioned or scheduled automatically; no old five-minute status poll restored. root must authorize any actual queue creation/binding/trigger separately.
- Final real Workerd tests rerun on exact final artifact: scheduled actual bounded model + committed clock/cursor guard and genuine sealed aggregate with corruption rejection 2/2. Native lease 2/2, continuation 2/2 (one calculation, no caller time, stop on current, bounded retry); earlier same unchanged model inputs import Workerd R2 1/1 and D1 Workerd 1/1. No production writes or official browser claims.

```sh
CITY_NATIONAL=1 MINIFLARE_PACKAGE=/path/to/miniflare/dist/src/index.js NATIONAL_LIFE_BUILD=/new/build NATIONAL_LIFE_INPUT_DIR=/new/build node --test development/society/world63-national-life-official-scheduled.test.mjs
node --test development/society/world63-national-life-official-lease.test.mjs development/society/world63-national-life-official-continuation.test.mjs
```
