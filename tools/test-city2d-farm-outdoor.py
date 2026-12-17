"""Walk the real 63-city map to the existing outdoor trial plot using player controls."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = os.environ["CITY_URL"]
assert base.startswith("http://127.0.0.1:")
out = Path(os.getenv("LIFE_DIR", "/tmp/xile-farm-outdoor-shots"))
out.mkdir(parents=True, exist_ok=True)


def verify(page, touch):
    name = "touch" if touch else "desktop"
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(30000)

    def press(locator):
        locator.tap() if touch else locator.click()

    def command(node, kind, op=None, on=page):
        def sought(r):
            if r.request.method != "POST" or not r.url.split("?")[0].endswith("/api/world/society"):
                return False
            payload = r.request.post_data_json
            return payload.get("type") == kind and (op is None or payload.get("op") == op)
        with on.expect_response(sought) as response:
            press(node)
        assert response.value.ok, response.value.text()
        return response.value.json()

    def point(player_game):
        return tuple(int(player_game.get_attribute("data-" + axis)) for axis in ("x", "y"))

    def walk_to_stop(player_page):
        # Existing bus stop on the same tile as the plot. The real route advances
        # on the canvas, not by seeding a player's API presence.
        stop = player_page.locator('#places [data-place="stop659"]')
        stop.tap() if touch else stop.click()
        player_page.wait_for_selector('#game[data-near="stop659"][data-route="idle"]', timeout=30000)
        px, py = point(player_page.locator("#game"))
        assert abs(px - 7892940) <= 20 and abs(py - 8350769) <= 20, (px, py)

    page.goto(base + "/open-world", wait_until="domcontentloaded")
    game = page.locator("#game")
    panel = page.locator("#society")
    expect(panel.get_by_role("button", name="市集", exact=True, include_hidden=True)).to_be_attached()
    press(page.locator("#civic"))
    press(panel.get_by_role("button", name="市集", exact=True))
    wheat = panel.locator("article").filter(has_text="小麦 · 余").first
    owned = command(wheat.get_by_role("button", name="购买 ·", exact=False), "shop")
    deposit = owned["account"]["deposit"]
    assert owned["me"]["bag"]["10"] == 1
    press(panel.get_by_role("button", name="去室外小麦示范田", exact=True))
    page.wait_for_selector('#game[data-near="district-0-10"]', timeout=120000)
    door_xy = tuple(int(game.get_attribute("data-"+axis)) for axis in ("x","y"))
    button = page.locator('[data-place="farm-trial-outdoor"]')
    press(button)
    page.wait_for_function("game.dataset.farmSite==='plot-ginkgo-1440' && game.dataset.route==='idle'", timeout=120000)
    x, y = [int(game.get_attribute("data-"+axis)) for axis in ("x","y")]
    assert 7893185 <= x <= 7893395 and 8350937 <= y <= 8351048, (x, y)
    assert (x,y) != door_xy
    press(button)
    modal = page.locator("#placeNote")
    sown = command(modal.get_by_role("button", name="播种一份小麦", exact=True), "farmTrial", "sow")
    assert sown["me"]["bag"]["10"] == 0 and sown["account"]["deposit"] == deposit
    assert sown["farmTrial"]["plotSite"] == "plot-ginkgo-1440"
    expect(modal).not_to_be_visible()
    for stage in ("sprout", "green", "ripe"):
        expect(game).to_have_attribute("data-crop-stage", stage, timeout=19000)
        game.screenshot(path=out / (name + "-outdoor-" + stage + ".png"), timeout=3000)
    press(button)
    reaped = command(modal.get_by_role("button", name="收获室外小麦", exact=True), "farmTrial", "harvest")
    assert reaped["me"]["bag"]["10"] == 2 and reaped["account"]["deposit"] == deposit
    expect(modal).not_to_be_visible()
    page.wait_for_function("!game.hasAttribute('data-crop-stage')")
    game.screenshot(path=out / (name + "-outdoor-after-harvest.png"))
    if os.getenv("FARM_TRADE") == "1":
        walk_to_stop(page)
        press(page.locator("#civic"))
        press(panel.get_by_role("button", name="市集", exact=True))
        stock = panel.locator("article").filter(has_text="小麦 × 2").first
        # Public asking price. 39 is intentionally above simulated NPC willingness
        # (max 37 today), keeping the sale attributable to the second real session.
        stock.get_by_role("spinbutton", name="摆摊单价").fill("39")
        stock.get_by_role("spinbutton", name="摆摊数量").fill("1")
        listed = command(stock.get_by_role("button", name="就地摆摊", exact=True), "stall", "open")
        stall = listed["me"]["stall"]
        assert stall["item"] == 10 and stall["left"] == 1 and stall["till"] == 0
        assert listed["me"]["bag"]["10"] == 1 and listed["account"]["deposit"] == deposit
        sx, sy = point(game)
        assert abs(stall["x"] - (sx - 54)) <= 5 and abs(stall["y"] - sy) <= 5
        panel.get_by_role("button", name="收款", exact=True).wait_for()

        with page.context.browser.new_context(
            viewport={"width": 390, "height": 844} if touch else {"width": 1240, "height": 820},
            is_mobile=touch, has_touch=touch,
        ) as buyer_context:
            buyer = buyer_context.new_page()
            buyer.on("pageerror", lambda e: errors.append(str(e)))
            buyer.goto(base + "/open-world", wait_until="domcontentloaded")
            buyer_panel = buyer.locator("#society")
            def buyer_market():
                for node in (buyer.locator("#civic"), buyer_panel.get_by_role("button", name="市集", exact=True)):
                    node.tap() if touch else node.click()
            buyer_market()
            travel = buyer_panel.get_by_role("button", name="去室外小麦示范田", exact=True)
            travel.tap() if touch else travel.click()
            buyer.wait_for_selector('#game[data-near="district-0-10"]', timeout=120000)
            local_plot = buyer.locator('[data-place="farm-trial-outdoor"]')
            local_plot.tap() if touch else local_plot.click()
            buyer.wait_for_function("game.dataset.farmSite==='plot-ginkgo-1440' && game.dataset.route==='idle'", timeout=120000)
            walk_to_stop(buyer)
            bx, by = point(buyer.locator("#game"))
            assert (bx-stall["x"])**2 + (by-stall["y"])**2 <= 150**2

            buyer_market()
            before = buyer.request.get(base + "/api/world/society").json()
            assert not before["me"]["bag"].get("10")
            assert before["account"]["deposit"] >= stall["price"]
            booth = buyer_panel.locator("article").filter(has_text=f"街摊 {stall['number']} · 小麦")
            checkout = booth.get_by_role("button", name="当面买一份 · 39 元", exact=True)
            paid = command(checkout, "stall", "buy", on=buyer)
            assert paid["me"]["bag"]["10"] == 1
            assert paid["account"]["deposit"] == before["account"]["deposit"] - stall["price"]
            expect(checkout).to_be_disabled()
            buyer_panel.screenshot(path=out / (name + "-outdoor-stall-receipt.png"))

        reserve = page.request.get(base + "/api/world/society").json()
        assert reserve["account"]["deposit"] == deposit
        assert reserve["me"]["stall"]["left"] == 0 and reserve["me"]["stall"]["sold"] == 1
        assert reserve["me"]["stall"]["till"] == stall["price"]
        collected = command(panel.get_by_role("button", name="收款", exact=True), "stall", "collect")
        assert collected["me"]["stall"]["till"] == 0
        assert collected["account"]["deposit"] == deposit + stall["price"]
        closed = command(panel.get_by_role("button", name="收摊并结算", exact=True), "stall", "close")
        assert closed["account"]["deposit"] == collected["account"]["deposit"]
        assert closed["me"]["bag"]["10"] == 1 and not closed["me"].get("stall")
        print(name, "sold one harvested unit at stop659 and settled once", flush=True)
    assert not errors, errors
    print(name, "walked to", (x,y), "and saw sprout, green, ripe and clean harvest", flush=True)


with sync_playwright() as pw:
    chrome=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"),args=["--no-sandbox"])
    try:
        for touch in (True,False):
            context=chrome.new_context(viewport={"width":390,"height":844} if touch else {"width":1240,"height":820},
                                       is_mobile=touch,has_touch=touch)
            try:
                verify(context.new_page(),touch)
            finally:
                context.close()
    finally:
        chrome.close()
