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

    def command(node, kind, op=None):
        def sought(r):
            if r.request.method != "POST" or not r.url.split("?")[0].endswith("/api/world/society"):
                return False
            payload = r.request.post_data_json
            return payload.get("type") == kind and (op is None or payload.get("op") == op)
        with page.expect_response(sought) as response:
            press(node)
        assert response.value.ok, response.value.text()
        return response.value.json()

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
