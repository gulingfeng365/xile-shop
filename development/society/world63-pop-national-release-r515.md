# R515 exact #609 national POP rebase, release evidence only

Actual Cloudflare read-only current deployment 9c65dcdb-cc94-425f-a4e5-f45d8738c719, Worker version 9fb4185b-d771-4947-8299-1429d023ef1d, 100% traffic; Git 8c585f770e7b59fdd61fcd7ce40fa79c07ad0879. Read actual current content and bindings, executed SHA-256 and unique-anchor/reversible insertion in Cloudflare connector JS. The only changed main text is 298 bytes; previous catalog runtime and all prior modules exactly unchanged. No staging or deployment.

```json
{
  "priorMain": {
    "name": "worker.js",
    "bytes": 3201571,
    "sha": "ea9fd78e81a3cbcd835e8d560d8bead994977434bf709865110e725ae96e9a76"
  },
  "candidate": {
    "sha": "e650120bed2670d94c50891d943aefa725ffb76cf171fd98b37bdbb426239df6",
    "bytes": 3201869,
    "offset": 1425372,
    "delta": [
      [
        1425372,
        0,
        "if([\"/occupation-national-pilot\",\"/occupation-national-pilot/api\",\"/occupation-national-pilot/panel.js\"].includes(i.pathname)){try{const M=await import(\"./pop-national-runtime.mjs\");return await M.fetchNationalPopulationPilot(r,o,A2)}catch{return j0(\"独立全国人口试点暂不可用。\",503)}}"
      ]
    ],
    "inverse": true
  },
  "unchangedModules": [
    {
      "name": "pop-named-market-runtime.mjs",
      "bytes": 923069,
      "sha": "385ebef1ae9becbf3b7e5f912eff68d6734640e552c9e23468395d2d06a8baf8"
    },
    {
      "name": "pop-pilot-runtime.mjs",
      "bytes": 1288467,
      "sha": "0c523b87806b466bb3d2266887cfeb465db5e31d1a041a83c877ab2ba3f56803"
    },
    {
      "name": "pop-retail-pilot-runtime.mjs",
      "bytes": 1340193,
      "sha": "bafb9515349e165291d41c397690e87177c732599d7ed5d600b0fecf584f141c"
    },
    {
      "name": "pop-service-pilot-runtime.mjs",
      "bytes": 1355787,
      "sha": "b75ab454bd50ba5b6de41c10469e416e1abba01686db0af837e9c45f3ed34eb5"
    },
    {
      "name": "pop-catalog-staffing-runtime.mjs",
      "bytes": 1189214,
      "sha": "1a1675838d34b998dec827d0a0d6ba6be958d26f10a8998fd1cdb30e74196bcc"
    },
    {
      "name": "pop-lifecycle-pilot-runtime.mjs",
      "bytes": 967904,
      "sha": "c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035"
    }
  ],
  "bindingCount": 45,
  "existingD1Count": 8,
  "isolatedNationalReady": {
    "ready": 1,
    "revision": 0,
    "year": 0,
    "cursor": 296,
    "cities": 63,
    "districts": 296,
    "population": 25000000,
    "cohorts": 38172,
    "events": 0
  },
  "ordinaryDedicatedAccountCount": 1,
  "runtimeSha": "c15034a59602231443c866a8591dafa4511a27d4b939a2ab63cc4fbff59d51ce",
  "runtimeBytes": 967072
}
```

Physical D1 isolation verified by exact binding UUID comparison; current dedicated national DB is distinct from all eight existing D1 bindings. QA3 account aggregate one, non-admin; no UID or credentials published. Secure sign-in not confirmed. Preserve existing 45 bindings exactly, append POP_NATIONAL_DB (existing isolated D1) and WORLD63_POP_NATIONAL_ACTIVE=isolated-national-pop-v1, WORLD63_POP_NATIONAL_ID=world63-national-pop-v1, WORLD63_POP_NATIONAL_EPOCH=synthetic.pop.national.v2, WORLD63_POP_NATIONAL_UID (authorized dedicated account private stable UID). No reimport/reseed/bootstrap/reset. Current active main may change before rollout; run generic release composer against exact new active main and all modules. Old #609 exact R502 native 1/1 and 13/13 shared lifecycle tests, prior #573 runtime test and hash reused, but current environment mounted read-only and old artifacts gone. No R515 native or official browser test performed. Need rebuild exact runtime via existing generator and run latest packed candidate regression after environment restore; do not label this checkpoint live.

## Actual latest native verification, subsequently completed
Restored scoped scratch access; rebuilt from the exact branch with esbuild 0.28.2; original runtime hash c15034a59602231443c866a8591dafa4511a27d4b939a2ab63cc4fbff59d51ce (967072 bytes) confirmed byte-identical. Exact R515 candidate e650120bed2670d94c50891d943aefa725ffb76cf171fd98b37bdbb426239df6 assembled from verified actual main and all six previous auxiliary modules. `CITY_NATIONAL=1 MINIFLARE_PACKAGE=<SDK> NATIONAL_MAIN=<candidate> NATIONAL_PRIOR_MAIN=<R515> NATIONAL_AUX=<6 current modules> NATIONAL_RUNTIME=<v2> node --test development/society/world63-pop-national-r515-native.test.mjs`: **1/1 passed** (115.147s actual test, 122.901s suite), actual A2 signed-cookie fixture rejected wrong/missing/expired/origin; initial 25M/38172 and rev0→2, one district and 38173 cohorts, exact replay and formal fixture untouched. No official account or production data used. Preserve previous source tests. Official acceptance still pending secure QA3 sign-in, current release lock, and exact CF route registration for each of `xn--fjqs1p.shop/occupation-national-pilot`, `xn--fjqs1p.shop/occupation-national-pilot/api`, `xn--fjqs1p.shop/occupation-national-pilot/panel.js`; no wildcard or unrelated route change, rollback remove only newly added routes if needed. Existing D1 remains ready and untouched.
