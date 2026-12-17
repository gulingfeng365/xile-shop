"""Log a visible fictional resident in the actual walking-map UI."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

BASE = os.environ["CITY_URL"]
SHOTS = Path(os.getenv("LIFE_DIR", "/tmp/xile-npc-sightings-shots"))
SHOTS.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"),args=["--no-sandbox"])
    try:
        page=browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True)
        observer=browser.new_page(viewport={"width":1240,"height":820})
        failures=[]
        for tab in (page,observer):
            tab.on("pageerror", lambda error: failures.append(str(error)))
            tab.goto(BASE+"/life",wait_until="domcontentloaded")
            tab.get_by_role("link",name="走进银杏路").click()
            tab.wait_for_function("typeof document.querySelector('#everyday')?.onclick === 'function'")
        page.locator("#everyday").tap()
        rides=page.locator("#rides")
        picker=rides.locator("select")
        resident=picker.locator('option[value^="ginkgo-"]').first.get_attribute("value")
        picker.select_option(resident)
        rides.get_by_role("button",name="行程与邀约",exact=True).tap()
        def observe(response):
            request=response.request
            return request.method=="POST" and "/api/world/society" in response.url and request.post_data_json.get("op")=="observe"
        with page.expect_response(observe) as receipt:
            rides.get_by_role("button",name="记下这次见闻",exact=True).tap()
        assert receipt.value.ok,receipt.value.text()
        sighting=receipt.value.json()["me"]["routineSightings"][0]
        assert sighting["resident"]==resident and sighting["activity"]
        assert not any(k in sighting for k in ("x","y","room","destination"))

        def contacts(tab,press):
            panel=tab.locator("#society")
            button=panel.get_by_role("button",name="熟人",exact=True,include_hidden=True)
            expect(button).to_be_attached()
            press(tab.locator("#civic"))
            press(button)
            return panel
        page.reload()
        record=contacts(page,lambda b:b.tap())
        expect(record.get_by_text("街坊见闻",exact=True)).to_be_visible()
        expect(record.get_by_text(sighting["activity"],exact=False)).to_be_visible()
        page.screenshot(path=SHOTS/"touch-private-sighting.png")
        expect(contacts(observer,lambda b:b.click()).get_by_text("街坊见闻",exact=True)).to_have_count(0)
        assert not failures,failures
        print("touch observed a present NPC; reload preserved the private record; second desktop could not see it")
    finally:
        browser.close()
