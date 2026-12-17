"""National-map browser proof: actual shuttle and footpath to two seeded Windmill Plain doors."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

BASE = os.environ["CITY_URL"]
OUT = Path(os.getenv("LIFE_DIR", "/tmp/xile-windmill-proof"))
OUT.mkdir(parents=True, exist_ok=True)
STOP = "stop241614972"
WINDMILL = "road-966459888"
MARKET = "road-966459889"

with sync_playwright() as runtime:
    browser = runtime.chromium.launch(
        executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"),
        args=["--no-sandbox"],
    )
    try:
        errors = []
        page = browser.new_page(viewport={"width": 390, "height": 844},
                                has_touch=True, is_mobile=True)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(BASE + "/open-world", wait_until="domcontentloaded")
        game = page.locator("#game")
        page.wait_for_function("game.dataset.near && typeof document.querySelector('#trip')?.onclick === 'function'")
        page.locator("#trip").tap()
        page.locator("#lines").get_by_role("button", name="风车原", exact=False).tap()
        # Ride the normal shuttle, not a saved-position fixture or client hook.
        page.wait_for_selector(f'#game[data-near="{STOP}"]', timeout=45000)
        expect(game).to_have_attribute("data-location", "street")
        expect(game).to_have_attribute("data-x", "7897140")
        expect(game).to_have_attribute("data-y", "8351489")
        page.screenshot(path=OUT / "windmill-stop.png")

        def walk(key, label, filename):
            before = (game.get_attribute("data-x"), game.get_attribute("data-y"))
            anchor = page.locator(f'#places [data-place="{key}"]')
            expect(anchor).to_have_attribute("aria-label", "步行到" + label)
            anchor.tap()
            page.wait_for_function(
                "key=>game.dataset.near===key && game.dataset.route==='idle'",
                arg=key, timeout=30000,
            )
            assert (game.get_attribute("data-x"), game.get_attribute("data-y")) != before
            expect(game).to_have_attribute("data-location", "street")
            page.screenshot(path=OUT / filename)

        walk(WINDMILL, "麦田风车", "windmill-door.png")
        walk(MARKET, "风车原集市", "windmill-market-door.png")
        assert not errors, errors
        print("实际接驳至 stop241614972，再步行到两个已登记门口；没有验证集市库存。")
    finally:
        browser.close()
