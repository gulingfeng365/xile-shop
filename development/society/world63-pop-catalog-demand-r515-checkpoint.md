# R515 #566 checkpoint, not a deployment
This source stack depends on #624, which replaces #609; catalog #528 is actually already online as R515. Do not stack earlier versions of same source. This branch adds only the original read-only #566 slice and new composition evidence.

Actual R515 read-only source check: active main ea9fd78e81a3cbcd835e8d560d8bead994977434bf709865110e725ae96e9a76, original 7 modules and 45 bindings. Catalog runtime SHA `1a1675838d34b998dec827d0a0d6ba6be958d26f10a8998fd1cdb30e74196bcc` differs from older artifact due newer packaging; relevant catalog gateway/D1 economy/roster/jobs/catalog source blobs identical to #566.
```json
[
  {
    "path": "development/society/world63-pop-catalog-staffing-gateway.mjs",
    "old": "96701d4f83375bba693635e6d8896643ac49cc72",
    "current": "96701d4f83375bba693635e6d8896643ac49cc72"
  },
  {
    "path": "development/society/world63-occupation-market-economy-d1.mjs",
    "old": "4cd8eab1b33c5fd40ebe7ea2140183b4c570cd19",
    "current": "4cd8eab1b33c5fd40ebe7ea2140183b4c570cd19"
  },
  {
    "path": "development/society/world63-occupation-roster.mjs",
    "old": "190da2887d723137c17475262776614835d9adbe",
    "current": "190da2887d723137c17475262776614835d9adbe"
  },
  {
    "path": "site/city2d-occupation-catalog.js",
    "old": "7dddf031d15824a770fe3500d96ab180e3232fe5",
    "current": "7dddf031d15824a770fe3500d96ab180e3232fe5"
  },
  {
    "path": "site/city2d-jobs.js",
    "old": "b9d89c93e0bea0663c36038a0b5fc228769fd23e",
    "current": "b9d89c93e0bea0663c36038a0b5fc228769fd23e"
  }
]
```
Actual read-only isolated catalog D1 marker catalog-staffing / synthetic.catalog-staffing.v1 / isolated-nonplayer-v1, revision1, seed phase2, 14 synthetic eligible identity records. National D1 independent ready1 rev0/year0/cursor296, 63 cities/296 districts, 25M population, 38172 cohorts, no events. Two physically distinct databases, distinct all other D1. Neither has been seeded/reset/written by this task.

Executed exact route insertion and reverse byte proof in Cloudflare connector JS on actual R515. National+catalog combined checkpoint and projected demand route:
```json
{
  "first": "e650120bed2670d94c50891d943aefa725ffb76cf171fd98b37bdbb426239df6",
  "second": "53e8dd241bf0ae7b816cec7ddf2ba5793b6c8a558fc643bd21f2ce1ed3544dca",
  "bytes": 3202199,
  "delta": [
    [
      1425644,
      0,
      "if([\"/occupation-national-demand-pilot\",\"/occupation-national-demand-pilot/api\",\"/occupation-national-demand-pilot/panel.js\"].includes(i.pathname)){try{const M=await import(\"./pop-national-demand-runtime.mjs\");return await M.fetchNationalCatalogDemand(r,o,A2)}catch{return j0(\"独立全国职业供需试点暂不可用。\",503)}}"
    ]
  ],
  "inverse": true
}
```
This is a hypothetical composition on R515 because national route is not officially activated. Actual current release must be acquired and #624 officially verified first. New generic composer `world63-pop-catalog-demand-release-compose.mjs <CURRENT_NATIONAL_ACTIVE_MAIN> <ALL_CURRENT_MODULES_MANIFEST> <CURRENT_AUX> <DEMAND_RUNTIME> <OUT> <EXPECTED_MAIN_SHA> <TESTED_RUNTIME_SHA>` conservatively verifies active anchor and preserves all auxiliaries. Old #566 runtime hash 852029b371a31a8d8026365a9f294f20db7b6aa73e8153779e40601c3d8db957; current environment read-only and files absent, rebuild with esbuild from this source and run joint native fixture; no R515 native/compiler/browser verification claimed. Prior #566 isolated native+Chromium 1/1 and #562 3/3 are historical evidence.

No new D1. After existing two pilots are available and independently official-tested, add only WORLD63_POP_NATIONAL_DEMAND_ACTIVE=isolated-readonly-catalog-projection-v1 and WORLD63_POP_NATIONAL_DEMAND_UID equal to authorized national QA3 private stable ID. Never allow catalog's QA UID or client-supplied identity as substitute. Wait for finished national pass (cursor296) before projection; after #624 QA one-district advancement, current-year pass is incomplete, so guard returns 409, not false completion. Authorized isolated operator may finish remaining districts after planned bounded verification, not reset or invent data. National report should show 63/296 labels, 204 roles, unknown real worker count, other districts quote null, actual pilot region using current snapshot; GET only, POST reject. No salary, assignments, formal worker, assets or state writes. Release lock and exact previous Worker rollback retained. Do not claim formal nationwide workforce or real appointments. 

## Actual subsequent R515 native verification
Scoped scratch access restored. Source needs the original #566 slice on #624 plus existing R515 `world63-pop-catalog-staffing-*` files (already formally merged). Rebuild from combined source with esbuild 0.28.2 `entryPoints:['development/society/world63-pop-catalog-demand-gateway.mjs'],bundle:true,write:false,format:'esm',platform:'neutral',define:{'globalThis.process':'{ "env": {"CITY_NATIONAL": "1"} }'}`. Actual runtime SHA `9b2efc555089af63ede69abc5bdda322797d660e14206a66e71790dfcb84fa1b`, 1,018,220 bytes; differs historical runtime hash and must use the new exact tested artifact. Current candidate main `53e8dd241bf0ae7b816cec7ddf2ba5793b6c8a558fc643bd21f2ce1ed3544dca` exact, unchanged old auxiliaries. Full `world63-pop-catalog-demand-r515-combined.qa.mjs` packed Workerd native passed after updating the obsolete title assertion to actual unchanged panel text. 9 modules, 52 fixture bindings and 9 isolated physical fixture databases; initial 296 districts/63 cities/25M/38172, 14 synthetic catalog identities. Both real independent gateway paths A2 auth scoped, wrong account denied, demand read-only required. Isolated qualified recommendations 11 then one legitimate catalog fixture hire and 10 remaining. Demand GET adds zero receipts, formal fixture zero writes, partial national year rejects 409, actual 1 district step. Old unrelated pilot DBs remain empty. No new production data access or official QA, #624 must be formally accepted first; R516 and later exact current main recompose if changed. Explicit website Worker routes only: `xn--fjqs1p.shop/occupation-national-demand-pilot`, `xn--fjqs1p.shop/occupation-national-demand-pilot/api`, `xn--fjqs1p.shop/occupation-national-demand-pilot/panel.js` — no wildcard. Update the current manifest for whichever active prior is used; do not add duplicate bindings or reseed.
