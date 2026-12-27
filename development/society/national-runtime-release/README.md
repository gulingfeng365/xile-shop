# c15034a national v2 runtime reconstruction and R516 exact evidence

Source unchanged from #609/624. Artifacts persisted as six independently readback-verified gzip/base64 text fragments, all from actual rebuilt byte-identical runtime. Concatenate trim whitespace and decode once, then gunzip, verify SHA256 `c15034a59602231443c866a8591dafa4511a27d4b939a2ab63cc4fbff59d51ce`, 967072 bytes. Compressed 240458 bytes SHA256 `dcd8203e13650d4b409e3af94f381982ab3710d6ae61551e7acc33ebbbcf6693`, total base64 320612 chars. Parts 00–04 each 60000, 05 20612. Reconstruct example (from this directory): `cat pop-national-runtime.gz.b64.part* | tr -d '\\n' | base64 -d | gzip -dc > pop-national-runtime.mjs; sha256sum pop-national-runtime.mjs`. Does not contain passwords, real UID, deployment metadata, D1 state or seed. No bootstrap code. Compiler exact esbuild 0.28.2 source script already present.

Actual R516 primary Worker 100% latest source read and exact local compose, verified all six prior auxiliary hashes, retained current road-view static changes.
```json
{
  "deployment": "d1519382-9654-4c74-825d-455797699132",
  "version": "46d037d1-84b3-48d6-b42a-071e4c4e35ba",
  "percent": 100,
  "mods": [
    {
      "name": "pop-catalog-staffing-runtime.mjs",
      "bytes": 1189214,
      "sha": "1a1675838d34b998dec827d0a0d6ba6be958d26f10a8998fd1cdb30e74196bcc"
    },
    {
      "name": "pop-lifecycle-pilot-runtime.mjs",
      "bytes": 967904,
      "sha": "c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035"
    },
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
      "name": "worker.js",
      "bytes": 3203663,
      "sha": "504e9fda23445138bfe17a3f60fb01f911370d15020e4fe114ff00ebe1686f9d"
    }
  ],
  "candidate": {
    "sha": "c222c7ee3e42d327ea117b78d1ea77e5508a3e72995f5f84303118a4507b003e",
    "bytes": 3203961,
    "offset": 1425372,
    "delta": [
      [
        1425372,
        0,
        "if([\"/occupation-national-pilot\",\"/occupation-national-pilot/api\",\"/occupation-national-pilot/panel.js\"].includes(i.pathname)){try{const M=await import(\"./pop-national-runtime.mjs\");return await M.fetchNationalPopulationPilot(r,o,A2)}catch{return j0(\"独立全国人口试点暂不可用。\",503)}}"
      ]
    ],
    "inverse": true
  }
}
```
Git R516 `1c55869723bc52b7b9571bf0a3da42fcdfada9b8`. Actual Workerd exact R516 HTTP test 1/1 (8.760s test): authorized synthetic session HTML and panel 200, wrong/missing/expired denied, when isolated DB not initialized API 409 (fail closed), cross origin rejected, zero events, formal fixture untouched. R515 prior exact full native already verified actual isolated national seed, 25M, rev0→2, one district and replay; R516 only static road-view fields changed, previous server/runtime hashes unchanged. Script `../world63-pop-national-r516-http.test.mjs` with same env variables as R515. This is not official QA.

To release only after coordinator confirms latest active exact main and current candidate SHA, preserve all original 45 bindings/modules, add five already-approved independent pilot bindings (existing D1, no reimport), create three new exact CF routes for same official Worker: `xn--fjqs1p.shop/occupation-national-pilot`, `xn--fjqs1p.shop/occupation-national-pilot/api`, `xn--fjqs1p.shop/occupation-national-pilot/panel.js`. No wildcard. Official QA3 secure account remains required; no production deployment, D1 writes or credentials in this PR. If release fails rollback to previous exact worker and remove only newly introduced routes, keep dedicated D1 unchanged.
