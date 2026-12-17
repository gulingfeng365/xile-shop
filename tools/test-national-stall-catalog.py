"""Use the actual national-map stall and sell freight grain to a separate touch session."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = os.environ["CITY_URL"]
shots = Path(os.getenv("LIFE_DIR", "/tmp/xile-stall-catalog-shots"))
shots.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    try:
        seller = browser.new_page(viewport={"width": 1240, "height": 820})
        buyer = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
        errors = []
        for who in (seller, buyer):
            who.on("pageerror", lambda error: errors.append(str(error)))
            who.goto(base+"/open-world", wait_until="domcontentloaded")
            who.set_default_timeout(18000)

        def press(who, item):
            item.tap() if who == buyer else item.click()

        def market(who):
            panel = who.locator("#society")
            tab = panel.get_by_role("button", name="市集", exact=True, include_hidden=True)
            expect(tab).to_be_attached(timeout=20000)
            press(who, who.locator("#civic"))
            expect(panel).to_be_visible()
            press(who, tab)
            expect(panel.get_by_role("heading", name="玩家挂单", exact=True)).to_be_visible()
            return panel

        def post(who, button, kind, op=None):
            def matches(response):
                request = response.request
                if request.method != "POST" or "/api/world/society" not in response.url:
                    return False
                body = request.post_data_json
                return body.get("type") == kind and (op is None or body.get("op") == op)
            with who.expect_response(matches) as reply:
                press(who, button)
            assert reply.value.ok, reply.value.text()
            return reply.value.json()

        left = market(seller)
        grain_shop = left.locator("article").filter(has_text="到站麦粮 · 余").first
        bought = post(seller, grain_shop.get_by_role("button", name="购买 ·"), "shop")
        assert bought["me"]["bag"]["8"] == 1
        item = left.locator("article").filter(has_text="到站麦粮 × 1")
        price = item.get_by_role("spinbutton", name="摆摊单价")
        price.fill("125")
        listed = post(seller, item.get_by_role("button", name="就地摆摊", exact=True), "stall", "open")
        assert listed["me"]["bag"]["8"] == 0
        seller.screenshot(path=shots/"desktop-grain-stall.png")
        right = market(buyer)
        offer = right.locator("article").filter(has_text="到站麦粮").filter(has_text="走到摊位旁交易")
        bought_by_peer = post(buyer, offer.get_by_role("button", name="当面买一份 · 125 元"), "stall", "buy")
        assert bought_by_peer["me"]["bag"]["8"] == 1
        assert bought_by_peer["account"]["deposit"] == 1875
        expect(right.get_by_text("到站麦粮 × 1", exact=True)).to_be_visible()
        buyer.screenshot(path=shots/"touch-grain-received.png")
        paid = post(seller, left.get_by_role("button", name="收款", exact=True), "stall", "collect")
        assert paid["account"]["deposit"] == bought["account"]["deposit"] + 125
        assert paid["me"]["stall"]["till"] == 0
        assert not errors, errors
        print("national market: real freight grain, posted physical stall, debit and collection verified", flush=True)
    finally:
        browser.close()
