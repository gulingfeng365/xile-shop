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

