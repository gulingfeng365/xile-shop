"""Take one real train in the legacy walking map and inspect its private history."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = os.environ["CITY_URL"]
shots = Path(os.getenv("LIFE_DIR", "/tmp/xile-rail-history-shots"))
shots.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    try:
        rider = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
        rider.set_default_timeout(25000)
        errors = []
        rider.on("pageerror", lambda e: errors.append(str(e)))
        rider.goto(base+"/life", wait_until="domcontentloaded")
        rider.get_by_role("link", name="走进银杏路").tap()
        rider.wait_for_selector("#game[data-near=home]")
        transport = rider.locator("#transport")
        def hit(label):
            transport.get_by_role("button", name=label, exact=True).first.tap()
        def walk(prefix):
            rider.locator('[data-place^="'+prefix+'"]').first.tap()
            rider.wait_for_function("p=>game.dataset.route==='idle'&&game.dataset.near.startsWith(p)", arg=prefix)
            rider.locator("#action").tap()
        rider.locator("#mobility").tap()
        hit("高铁与航空")
        hit("接驳到喜乐西站")
        rider.wait_for_selector("#transport:not([open])", state="attached")
        walk("metro-")
        walk("service")
        rail = transport.get_by_role("button", name="G101 → 云埠东站", exact=True)
        expect(rail).to_be_visible()
        rail.tap()
        def rail_op(op):
            return lambda r: r.request.method=="POST" and "/api/world/society" in r.url and r.request.post_data_json.get("type")=="railLife" and r.request.post_data_json.get("op")==op
        with rider.expect_response(rail_op("board")) as board, rider.expect_response(rail_op("arrive"), timeout=90000) as arrive:
            hit("上车出发")
            expect(rider.locator("#trainHud")).to_be_visible()
            rider.screenshot(path=shots/"touch-train.png")
        assert board.value.ok, board.value.text()
        assert arrive.value.ok, arrive.value.text()
        assert arrive.value.json()["me"]["railHistory"][0]["to"] == "云埠东站"
        expect(rider.locator("#status")).to_contain_text("云埠东站")
        rider.reload()
        society = rider.locator("#society")
        contact = society.get_by_role("button", name="熟人", exact=True, include_hidden=True)
        expect(contact).to_be_attached()
        rider.locator("#civic").tap()
        contact.tap()
        expect(society.get_by_text("已完成的铁路行程", exact=True)).to_be_visible()
        expect(society.get_by_text("高铁 · G101 · 喜乐西站 → 云埠东站", exact=False)).to_be_visible()
        rider.screenshot(path=shots/"touch-completed-trip.png")
        assert not errors, errors
        print("touch completed a real high-speed rail leg and retrieved the private history after reload", flush=True)
    finally:
        browser.close()
