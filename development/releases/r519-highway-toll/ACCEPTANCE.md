# R519 exact toll candidate acceptance

Base live main SHA: 51397b7143b03d3e1bbfc361d9e761e0aa7fcc2f0891358e0cc18cd884cd48fb.
Candidate main SHA: 4d3b8ed94fac03e5c92001b459173790915dfa837a75ff360c6bea28d168f0f0.
Candidate source PR: #648 at 81c04cfb0c46c71f31e09ff2c43151ccd3b0871a.
Integration builder fix #650 at 99e22d5c595ed4fd8271dda7b9e3ed1979b1a251.

- Derived from exact R519 live main; only 3/188 packed assets changed, 185 identical. All seven supplementary modules identical; 8 total.
- Full exact main plus 7 module runtime in an isolated local fixture, existing authorized rent-car and presence methods, a synthetic account/registered vehicle and verified road-mouth starting pose. The road-mouth setup is not a browser pickup claim.
- Chromium 158.0.8127.0, real candidate browser manual test: restored actual highway scene, pressed actual cruise button, moved to actual toll gate, stopped, pressed actual pay button, D1 count exactly one -2 receipt, refreshed without duplicate; observed console output: "formal gate manual stop/payment/reload in Chromium, exactly one 2 联邦币 debit".
- Chromium 158 ETC test: same fixture with ETC enabled, auto payment, resume cruise on actual road; distance advanced; refresh confirmed exactly one -2 receipt. Observed output: "formal gate ETC automatic passage/reload in Chromium, exactly one 2 联邦币 debit".
- Both authenticated candidate GET projections confirmed matching role scope, enabled flag, actual highway journey. No runtime exceptions.
- Native Node24 SQLite/road tests for source candidate: 9/9, separate manual/ETC financial path, denied vehicle/disabled flag/instant movement/insufficient balance/ETC-off, concurrent replay, saved progress. Exact live main browser acceptance reused these contracts.
- Exact delta UTF-16 roundtrip rebuilt identical main; all eight source and target module SHA-256 digests in highway-r519-proof.json. GitHub compressed payload was retrieved and actually decoded within Cloudflare connector (no API mutation), confirmed original 1,135,788 bytes and sha 08e2b3f3b308490b03974c6635e65661140791f211d640fa469209c5de7d45fe, 11 operations.
- No deployment, production bindings, player data, production toll or real currency touched. Existing production bindings must be retrieved at deploy time, kept unchanged, and explicitly authorized plain-text flag WORLD63_HIGHWAY_TOLL=authorized-v1 added only if current main remains exact R519. Actual website test remains necessary. If current production main differs, stop and rebase/reverify.
- Existing presence is an ephemeral visual sample; the bounded stored journey blocks instantaneous progress but is not a complete anti-cheat authority. Long-distance concurrent load remains to be tested.
