# Station purchase-status drawer — local UI candidate

In the existing station wayfinding panel, the new collapsed text entry
only appears at a G101/G102 station with a real, walkable 01 check-in
destination. It has no purchase, boarding, transport mode or navigation
button of its own. The original 01 button still runs the unchanged
station walk action. On request failure the original controls stay
usable. Closing the station panel or leaving its scope discards the
request, so no stale message is shown in a newer scene.

Inside: “未开售，本站暂无可购买班次。” The rows list only defined directions
from that actual station, without departure, arrival, fare, or stock
inference. Clock state is taken from the admitted server’s physical
phase; confirmation does not mean availability. The route reads
“站厅路径：站内导览牌 → 01 高铁检票口。原现场核验入口不变；现场检票不是购票。”
No changes to actual travel timing or zero-fee boarding policy.

## Minimal shared-file integration (not applied in this checkpoint)

1. Add `city2d-rail-purchase-panel.js` to the existing frontend asset
   list in `tools/build-city2d-worker.py` and its matching formal bundle
   manifest. Verify the real deployed package contains and imports it.
2. In `site/city2d.js`, import `attachRailPurchasePreview`. In original
   `showTerminalWayfinding()` after the existing `for(const row of rows)`
   loop and before `stop();clearInput();modal.showModal()`, attach:

```js
const previewScope=(!society?.sessionRejected()&&society?.visualReturnScope())||null;
if(previewScope){
 attachRailPurchasePreview({choices,station,rows,modal,current:()=>
  current()&&!society?.sessionRejected()&&society?.visualReturnScope()===previewScope});
}
```

3. Wire the independent GET handoff in `RAIL_PURCHASE_PREVIEW.md`; do not
   edit the transit POST handler. The collapsed drawer needs no extra
   network read until opened. A missing endpoint or auth state must not
   remove the original walk/check-in controls.
4. Use a formal ordinary role only for eventual approved acceptance.
   Simply walk to the station guide sign, open the drawer, confirm
   not-on-sale and the existing guide choices, and do not initiate
   any checkout, payment, or actual boarding. Check a narrow Android
   viewport in portrait, including exit and keyboard/return controls.

## Verified in isolation

`node --test tools/rail-native-role-worker-sqlite.test.mjs` (Node 24).
8/8 assertions in the existing fixture suite, including two new UI
groups. For the positive UI path the exact R132
`showTerminalWayfinding`/ `terminalWayfinding` excerpts run with the
new real drawer module and a loopback GET through the official
auth/clock path. Actual markup creation is driven against a minimal
DOM interface fixture, which does not assert CSS, layout, or touch.
The original walking control is triggered through its real handler and
still chooses `plan('service')`. Other station type/foreign routes, no
check-in entry, network failure, and closed/stale panel do not affect
the original controls. No Chromium engine was available to execute a
real DOM (system executable wrapper pointed at a missing runtime and
Playwright engines were absent). No live deployment or acceptance.
