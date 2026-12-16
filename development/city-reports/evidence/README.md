# City entrance screenshots

These screenshots come from isolated, ephemeral Society previews entered through `/life` and the real City2D link.

| Mode | Before | After |
|---|---|---|
| Desktop, 1200 × 840 | `ginkgo-before-desktop.png` | `ginkgo-after-desktop.png` |
| Touch emulation, 390 × 840 | `ginkgo-before-touch.png` | `ginkgo-after-touch.png` |

The before image shows the player outside the original 银杏中学 entrance; the after image shows the player inside on floor 1. Touch mode uses a mobile viewport, touch capability, and Playwright `tap()` activation. Both runs asserted the floor, found the classroom interaction, and reported no page errors. The managed preview closed when its test exited.

Reproduction:

```sh
CITY_NATIONAL=1 ENTER=1 node tools/with-society-preview.mjs python tools/test-ginkgo-campus.py
CITY_NATIONAL=1 MOBILE=1 ENTER=1 node tools/with-society-preview.mjs python tools/test-ginkgo-campus.py
```
