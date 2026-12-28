# R838 first-person camera async ownership fix

Actual R838 100% version 88c6ee35-0f3c-400b-9b9f-979779014c27 / deployment 6091cf53-673b-4a1b-af87-7585aac29a79 / main 1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d. Actual embedded city2d asset SHA 3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719 -> 58f417faabb8b6dd72d86227bcf94c32b31be60a57beea661ba65550e0f1d8fa. Three unique exact local anchors, exact inverse verified. No whole packed assets, shared release changes, map, position, movement, route, seat, role, authorization, fullscreen implementation or data writes.

Defect one: old asynchronous first-person import/fullscreen catch always called closePerspective, even if eyeTicket was no longer current. When a second camera request completed before the first rejected, the first destroyed the successful new camera and showed a false failure. New catch only acts for its current ticket. Defect two: fullscreenchange only closed an already mounted perspective; leaving and returning to fullscreen while import pending allowed the old view to appear unexpectedly. New eyeOpening tracks current pending load and closes its ticket on fullscreen exit; finally only clears its own pending token.

Actual exact R838 old/new host block V8 execution, with controlled synthetic DOM/fullscreen/import promises (dependency seam only; no live browser): old active=false/disposes=1/notice=1 after newest success then stale reject, new active=true/disposes=0/notice=0; old active=true after leave/reenter pending, new active=false; existing explicit board close pending, current failure and normal return to overhead all preserved. In all ten old/new scenarios official map route stop() calls zero. This is a reproducible view race fix, not a claim every device supports fullscreen or every camera/transport issue is fixed.

Actual Native Node24.24.0 isolation now PASS 3/3 duration39.433ms after regular cloud attach; verified local exact R838 city asset, applied three anchors to same candidate SHA, executed saved test through read-only stdin. Synthetic DOM/module controlled test, not browser. Reproduce:
```sh
node --test tools/city2d-perspective-switch-race.test.mjs
```
It extracts the current canonical exact block and reconstructs the prior block with the three inverse anchors; tests current/obsolete async ownership and normal closing. Future official browser testing should use a dedicated authorized role during walking navigation and normal ride only; test no route cancellation and unchanged current trip. User asked to pause releases; no deployment.
