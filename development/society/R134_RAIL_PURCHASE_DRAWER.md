# R134 G101/G102 rail preview — integrated source checkpoint

This checkout contains the actual map guide call, actual owner Worker GET
dispatch and map-asset build list. It does NOT contain the previously
developed native-CID railway storage experiment, a checkout, a quote,
actual departures, fares, seat inventory, or any new boarding behavior.

Vanilla source baseline: `212489ea6de8b7d9361965fc79e8dfb952b6ee62`
(`development/release/r134-city-job-currency-preview.json`). Running
R134 package SHA-256 `7192b3eebd1c511a7475a215294c252d2c6de50747202ef7362b888912536492`
was inspected locally. Its `/city2d.js` `showTerminalWayfinding` body and
`/city2d-terminal.js` `terminalWayfinding` body are byte-identical to
the checked-in baseline. Disk package assets themselves include release
formatting/module versions and are not identical to whole source files.
The running Worker is transpiled; the GET dispatch in this candidate
uses the R134 source entry, not a direct string patch or claim of
exact reproduction of the running Worker.

Visible at the supported physical station guide signs only:
“未开售，本站暂无可购买班次”; actual G101/G102 directions; current
official motion clock state; “原现场核验入口不变；现场检票不是购票.”
Station walk still calls the original existing `plan('service')`.
Missing preview/auth/clock cannot remove original guide choices. No
change to `worker.mjs`, `rail-life.mjs`, DB schemas, on-site zero-fee
board, gate, receipt, timing, or asset provisioning.

`node --test tools/r134-rail-purchase-drawer-http.test.mjs` on Node 24:
5/5. Case coverage: original zero-fee Worker POST + zero receipt and
unchanged replay/unused checkout; real official preview GET with
synthetic session and isolated SQLite; actual drawer through the now
present station source hook and same real loopback HTTP, original
walk callback retained; absent/failing/stale draw cannot affect controls;
candidate module is present in the build asset list and the map import.
The harness consumes the actual candidate hooks without in-memory patching.
It supplies an isolated clock/D1-shaped SQLite fixture and a minimal
DOM, not a real browser, workerd instance, or formal user. No release,
shipment approval or real account actions were done. Production
acceptance still needs a built package and viewing the guide panel on
the formal site without boarding or purchasing.
