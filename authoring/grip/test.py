"""Run the real /explore fullscreen entrance. Supply only a synthetic inventory."""

import base64
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
items = {
    "noodles": "夜读热汤面",
    "tea": "绿意补给茶",
    "soda": "柑橘气泡饮",
    "unsweetened-oolong": "无糖乌龙茶",
}
url = os.getenv("GRIP_ORIGIN", "http://127.0.0.1:8111") + "/explore?peopleAt=1.17"
with sync_playwright() as w:
    browser = w.chromium.launch(
        executable_path=os.getenv("CHROME", "/usr/bin/chromium"),
        args=["--no-sandbox", "--enable-unsafe-swiftshader"],
    )
    for mobile in (False, True):
        page = browser.new_page(
            viewport={"width": 390 if mobile else 960, "height": 760 if mobile else 640},
            is_mobile=mobile,
            has_touch=mobile,
        )
        errors = []
        page.on("pageerror", lambda e, errors=errors: errors.append(str(e)))
        page.on(
            "console",
            lambda m, errors=errors: errors.append(m.text[:180]) if m.type == "error" else None,
        )
        page.route(
            "**/api/**",
            lambda r: r.fulfill(
                json={
                    "user": {"id": "test"},
                    "inventory": [{"id": k, "name": v, "quantity": 2} for k, v in items.items()],
                }
            ),
        )
        page.goto(url)
        assert not page.evaluate(
            "performance.getEntriesByType('resource').some(x=>x.name.includes('.glb'))"
        )

        def activate(selector, page=page, mobile=mobile):
            target = page.locator(selector)
            if mobile:
                target.tap()
            else:
                target.click()

        activate("#enter")
        page.wait_for_function("!!document.fullscreenElement")
        page.wait_for_selector("#inspect-walker", timeout=50000)
        for item, label in items.items():
            activate("#exp-bag-open")
            activate('[aria-label="拿出' + label + '"]')
            capture = page.wait_for_selector(
                '#exp-carry-view image[data-grip="' + item + '"]', timeout=22000
            )
            raw = capture.get_attribute("href")
            assert raw.startswith("data:image/png;base64,")
            if not mobile:
                (out / ("render-" + item + ".png")).write_bytes(base64.b64decode(raw.split(",")[1]))
            page.wait_for_timeout(300)
            page.screenshot(path=out / (("m" if mobile else "d") + item + ".png"), animations="disabled")
            activate("#exp-put-away")
            assert page.locator("#exp-carry-view").is_hidden()
            assert not errors, errors
            print("touch" if mobile else "mouse", item, "OK")
        activate("#exit")
        page.wait_for_function("!document.fullscreenElement")
        assert not errors, errors
        page.close()
    browser.close()
