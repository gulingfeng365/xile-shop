# R522 pre-rebase / Cloudflare routing evidence

Read-only inspection before next official release. Formal Git 36e5c7350f2bb3785ca27a3a27e0374a86ca7c81; society source blob 2b3885e523efbad43520a2bf80af4473a0ae922b (+84 characters over R519 source blob 2518f1873b26eb8947abb7b111cca4821dc72c93). Household UI anchor appears exactly once, no installed household link. Actual active packed main during inspection 682378950a8868032ac20b5578731abcbf778de8fbb55d83eb16d9386429fc01; packed society uncompressed SHA 964c8762cf8d199966529d54bac0a7140cfd3eb30b965f7ae07e6903d08c3371; route and UI anchors both exact and unique. Packed society differs from Git source even after normalizing import cache suffixes: preserve all actual packed modifications, only insert new line and dependent cache references. Do not use R519 numerical offsets or overwrite current source. Wait for actual next deployment and rebuild once from its precise main.

Cloudflare zone 47a5774c57133a7855b6ee86e146a886, 163 existing worker routes at inspection; no household-economy routes and no broad /api/* fallback. All 7 existing hostnames serve the same official map /open-world*, /world63-assets/* and /api/world/world63/society*; new exact handler cannot be reached from any host without route registration. Prioritized 6 additions:

- https://xn--fjqs1p.shop/api/world/world63/household-economy
- https://xn--fjqs1p.shop/api/world/world63/household-economy/page
- https://xn--fjqs1p.shop/api/world/world63/household-economy/panel.js
- https://qa2.xn--fjqs1p.shop/api/world/world63/household-economy
- https://qa2.xn--fjqs1p.shop/api/world/world63/household-economy/page
- https://qa2.xn--fjqs1p.shop/api/world/world63/household-economy/panel.js

Every route maps to xile-world63-official. Other established QA1, QA3~QA6 hosts may receive the same 3 narrow exact paths for shared UI parity only under existing authorization; these are not new test evidence. Never register a wildcard API route. Verify actual list pre/post publication; record each new route id, and on rollback delete only the ids created by this release, retaining all existing route records. No new binding, D1, data write or source overwrite. Keep worker session same-site and native per-principal checks. #660 separately pending migration authorization. No route created or deployment performed during this inspection.

Existing exact R519 isolated HTTP and SQLite / actual official QA2 narrow read-only evidence reused. New test scope: verify latest server auth and UI anchor/current packed assets, check official and QA2 exact route registration, then actual logged-in QA2 page/API (same account only) plus unsigned/cross-origin negative controls; no unrelated re-testing. Browser acceptance remains pending.
