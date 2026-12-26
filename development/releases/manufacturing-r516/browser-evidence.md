# Actual candidate local browser and native D1 evidence

2026-12-26 UTC; this is isolated Miniflare/workerd + Chromium 158 testing, NOT deployment or official site acceptance. Main SHA256 `cb2381d3b983314244d029f1c5a6176b0d904207aad96543a34afdfe208c7964`; runtime SHA256 `2730f41a577e97f58c6c15c584fcc57ac58afa83bfa34df694e22fb6ea7476c3`.

- Native seed 57 statements, 15 tables; independent canary; failed atomic seed rolled back, duplicate bootstrap and mixed binding denied.
- Desktop 1280×800 full walkthrough passed; actual touch 390×844 full walkthrough passed in separate fresh native D1 (274s; exit 0). The original combined run exceeded the test timeout during its second viewport; isolated rerun passed. No changed product code between viewports.
- Both: original A2 sessions reject anonymous and wrong UID on API/page/script; cross-origin mutation rejected. Operation worker 8 actual commute steps (71.43m), inspection worker 16 steps (140.08m); two real mapped doors each, checked in. Receive→mill→inspect→ship. Three reloads and same request-ID replay; four receipts, one shipment; factory cash 62, cost 32, revenue 30, retained flour 1, buyer flour 1, wages 0. No page errors, no horizontal overflow, no writes to official-shaped synthetic session/user canary.
- Screenshot SHA256 desktop: 13c7f257014ab577bd4181ff709de43f22b6081d724dd90d115c6bc4b04c5023; mobile: 00b7dc000dbfcf7b41de34cfff358515b4fe30b1dcf29398a82335a445db602f. They were generated locally, not taken on production website.
- Publication still requires current production rebase, independent D1 and minimum test account, release lock, exact binding verification and official site acceptance by release owner. No formal DB or existing player assets accessed or written.
