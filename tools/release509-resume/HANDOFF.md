# R509 authentic auto-bus approach refresh scheduler

Official QA2: same role, same journey, refresh on first walk to 1路; preserved current position x7842816/y8345408, HUD stays "正在重新计算步行到「总统府·西里东行」的路线", route idle, no JS errors. Actual exact R509 worker d65f0c29be4004f05bea6b2f1a1a9140402d807133047eb8c146be4af3aaf5b4, Git 9661afff5c5f924a623a93761fb694c86e515689. Source remoteBusApproach only advanced one 5ms search slice per expensive paint. Fix separates pathfinding from paint with one 12ms timer chain; the map's next normal frame alone consumes the result/start walk. Same scope, auth, scene, exact feet, route, ground revision, active/live clock, sheets and visibility guards. No position write, teleport, fee, arrival or seat operations. Existing walk sweep, collision and route semantics unchanged.

Exact candidate 4b946728a8adc9035451e51a4937be275ad046069aafd7b13ca63ec7ffe087ce; only city2d.js and open-world.html cache link differ, 185 other static records and server bytes unchanged. Deterministic generator can reapply the narrow anchors to the latest verified production Worker if it advanced; exact SHA input required, reverse bytes check. UTF-16 descending delta with old-range SHA for R509 only. No production deployment from this branch.

Actual isolated exact map: stop route ct329/0|1/1/10 from 总统府·西里东行, curb x7842370/y8325234. Original search 248 5ms paint-bound slices (~49.6s at 200ms frame); candidate real timer/slow 200ms frame completed after 3.048s/15 test frames, both 861.6168128542494m. Actual map path swept at 3-unit intervals, same exact curb, no altered proof. Separate tests stop stale timer on identity, auth, route, scene, movement, pause, hidden, overlay, ground changes; same eligible job resumes after temporary pause, invalidated job discarded. 3/3 pass. Official browser re-test remains pending.

Commands:
    node tools/release509-resume/build-exact.mjs BASE OUTPUT BASE_SHA EXTRACT DELTA
    CITY_NATIONAL=1 node tools/release509-resume/verify-real-route.mjs BASE_EXTRACT EXTRACT
    CITY_NATIONAL=1 node tools/release509-resume/verify-http.mjs OUTPUT OUTPUT_SHA EXTRACT

Rebased exact R510 baseline Worker 08ca5e6e16f9172b03ad1aeab7c005365466971eac49ecd958e5312f9dd64620, Git cfb0c3944ff29c8bca3d181911a1b6178bf0171f; candidate 56e8983f9b1729a64461c721d1a7cf5ca6da3c70c4c2c2daa111bfa1d11f3a49. R510-manifest and R510-delta are binding for this release; R509 records are historical. All 185 unrelated compressed records incl. R510 city2d-roam untouched; exact reversible patch only adds scheduler and changes two remoteBusApproach anchors.
