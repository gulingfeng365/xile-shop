# R475 lifecycle release candidate
Exact previous formal source 5640b5e53cb04747a2d95943723e00305bea8e17 and active Worker main ae0d845ec157620f4cd6c6c80368626e56c45a95a2f2e76cb7a551b1cf5d7386. Local main patched SHA 7f46be3d5328ccaa8121968a18a37c89e32041d331d78b2021e73dc2331f791b.
Compile the Worker module with esbuild 0.28.2:
```sh
esbuild development/society/world63-population-lifecycle-runtime.mjs --bundle --platform=browser --format=esm --define:globalThis.process='{"env":{"CITY_NATIONAL":"1"}}' --define:process.env.CITY_NATIONAL='"1"' --outfile=pop-lifecycle-pilot-runtime.mjs
CITY_NATIONAL=1 MINIFLARE_PACKAGE=/path/to/miniflare/dist/src/index.js LIFECYCLE_RUNTIME=$PWD/pop-lifecycle-pilot-runtime.mjs node --test development/society/world63-population-lifecycle-compiled-native.test.mjs
```
Exact validated SHA c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035. The national mode must be defined at compile time, not mutating global process in the real Worker: first compiled artifact lacked the globalThis.process define and returned 404; that artifact must not be activated. Corrected compiled runtime tested against native Workerd and dedicated local D1, actual 3 stages/7 events, age19 unemployed/graduated and age66 retired, 25M population conserved and all five other DB canaries unchanged. Ordinary/wrong principal, wrong map and aliased bindings reject. No official publication claimed until root verifies.
