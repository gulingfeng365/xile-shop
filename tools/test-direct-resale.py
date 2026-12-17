"""Play the isolated /life direct-resale flow on desktop and mobile Chromium."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = os.environ["CITY_URL"]
API = "/api/world/society"
SHOTS = Path(os.environ.get("LIFE_DIR", "/tmp/xile-direct-resale-shots"))
SHOTS.mkdir(parents=True, exist_ok=True)


def trade(seller, buyer, mobile):
    label = "mobile" if mobile else "desktop"
    errors = []
    for page in (seller, buyer):
        page.on("pageerror", lambda error: errors.append(str(error)))

    def press(button):
        button.tap() if mobile else button.click()

    def market(page, reload=False):
        if reload:
            page.reload(wait_until="domcontentloaded")
        else:
            page.goto(BASE + "/life", wait_until="domcontentloaded")
            press(page.get_by_role("link", name="走进银杏路"))
            expect(page).to_have_url(BASE + "/city2d")
        panel = page.locator("#society")
        # The shell shows its button before the module registers the handler.
        expect(panel.get_by_role("button", name="市集", exact=True, include_hidden=True)).to_be_attached()
        press(page.locator("#civic"))
        expect(panel).to_be_visible()
        press(panel.get_by_role("button", name="市集", exact=True))
        expect(panel.get_by_role("heading", name="玩家挂单", exact=True)).to_be_visible()
        return panel

    def post(page, button, kind):
        def matches(response):
            req = response.request
            return response.url.endswith(API) and req.method == "POST" and req.post_data_json.get("type") == kind
        with page.expect_response(matches) as reply:
            press(button)
        assert reply.value.ok, reply.value.text()
        return reply.value.json()

    def saved(page):
        response = page.request.get(BASE + API)
        assert response.ok, response.text()
        return response.json()

    s = market(seller)
    item = s.locator("article").filter(has_text="营养餐 · 余").first
    stock = post(seller, item.get_by_role("button", name="购买 ·"), "shop")
    assert stock["me"]["bag"]["6"] == 1
    price = s.get_by_role("spinbutton", name="挂单单价")
    price.fill("125")
    assert price.evaluate("(field) => field.validity.valid")
    listing = post(seller, s.get_by_role("button", name="上架一份"), "sell")
    assert listing["me"]["bag"]["6"] == 0
    expect(s.get_by_role("button", name="撤单", exact=True)).to_be_visible()
    seller.screenshot(path=SHOTS / f"{label}-listing.png")

    b = market(buyer)
    offer = b.locator("article").filter(has_text="营养餐 · 125 元")
    expect(offer).to_have_count(1)
    before = saved(buyer)["account"]["deposit"]
    bought = post(buyer, offer.get_by_role("button", name="买下", exact=True), "purchase")
    assert bought["account"]["deposit"] == before - 125
    assert bought["me"]["bag"]["6"] == 1
    b = market(buyer, reload=True)
    expect(b.get_by_text("营养餐 × 1", exact=True)).to_be_visible()
    expect(b.get_by_text("营养餐 · 125 元", exact=True)).to_have_count(0)
    buyer.screenshot(path=SHOTS / f"{label}-purchased.png")
    assert saved(buyer)["account"]["deposit"] == before - 125
    assert saved(seller)["account"]["deposit"] == stock["account"]["deposit"] + 125
    assert not errors, errors
    print(f"{label}: listed at 125, one delivery, exact debit and credit after reload", flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    try:
        for mobile in (False, True):
            options = {
                "viewport": {"width": 390, "height": 844} if mobile else {"width": 1240, "height": 820},
                "is_mobile": mobile,
                "has_touch": mobile,
            }
            seller = browser.new_context(**options)
            buyer = browser.new_context(**options)
            try:
                trade(seller.new_page(), buyer.new_page(), mobile)
            finally:
                buyer.close()
                seller.close()
    finally:
        browser.close()
