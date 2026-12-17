"""Observe actual server-sampled crop stages on touch and desktop in one preview."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

base = os.environ["CITY_URL"]
assert base.startswith("http://127.0.0.1:")
out = Path(os.getenv("LIFE_DIR", "/tmp/xile-farm-visual-shots"))
out.mkdir(parents=True, exist_ok=True)


def verify(page, touch):
    name = "touch" if touch else "desktop"
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(22000)

    def press(node):
        node.tap() if touch else node.click()

    def command(node, kind, op=None):
        def chosen(r):
            if r.request.method != "POST" or not r.url.split("?")[0].endswith("/api/world/society"):
                return False
            body = r.request.post_data_json
            return body.get("type") == kind and (op is None or body.get("op") == op)
        with page.expect_response(chosen) as response:
            press(node)
        assert response.value.ok, response.value.text()
        return response.value.json()

    def desk():
        press(page.locator("#action"))
        press(page.locator("#rides").get_by_role("button", name="逛菜市场", exact=True))
        return panel

    page.goto(base + "/open-world", wait_until="domcontentloaded")
    panel, game = page.locator("#society"), page.locator("#game")
    expect(panel.get_by_role("button", name="市集", exact=True, include_hidden=True)).to_be_attached()
    press(page.locator("#civic"))
    press(panel.get_by_role("button", name="市集", exact=True))
    wheat = panel.locator("article").filter(has_text="小麦 · 余").first
    seeded = command(wheat.get_by_role("button", name="购买 ·", exact=False), "shop")
    assert seeded["me"]["bag"]["10"] == 1
    press(panel.get_by_role("button", name="去菜市场", exact=True))
    page.wait_for_selector('#game[data-near="district-0-10"]', timeout=120000)
    press(page.locator("#action"))
    page.wait_for_selector('#game[data-floor="1"]')
    press(page.locator('#places [data-place=service]'))
    page.wait_for_function("game.dataset.near==='service' && game.dataset.route==='idle'")
    expect(game).not_to_have_attribute("data-crop-stage", "sprout")
    desk()
    seeded = command(panel.get_by_role("button", name="播种一份小麦", exact=True), "farmTrial", "sow")
    assert seeded["me"]["bag"]["10"] == 0
    press(panel.locator("form button").first)
    for stage in ("sprout", "green", "ripe"):
        expect(game).to_have_attribute("data-crop-stage", stage, timeout=19000)
        game.screenshot(path=out / (name + "-" + stage + ".png"), timeout=3000)
    desk()
    harvested = command(panel.get_by_role("button", name="收获示范田小麦", exact=True), "farmTrial", "harvest")
    assert harvested["me"]["bag"]["10"] == 2
    press(panel.locator("form button").first)
    page.wait_for_function("!game.hasAttribute('data-crop-stage')")
    game.screenshot(path=out / (name + "-after-harvest.png"))
    assert not errors, errors
    print(name, "sprout -> green -> ripe -> empty from actual server presence", flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    try:
        for touch in (True, False):
            context = browser.new_context(viewport={"width": 390, "height": 844} if touch else {"width": 1240, "height": 820},
                                          has_touch=touch, is_mobile=touch)
            try:
                verify(context.new_page(), touch)
            finally:
                context.close()
    finally:
        browser.close()
