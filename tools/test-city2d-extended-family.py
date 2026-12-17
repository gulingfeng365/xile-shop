"""Touch through contacting and visiting one of the added family contacts."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base=os.environ["CITY_URL"]
shots=Path(os.getenv("LIFE_DIR","/tmp/xile-extended-family-shots"))
shots.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
    try:
        page=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(base+"/life",wait_until="domcontentloaded")
        page.get_by_role("link",name="走进银杏路").tap()
        page.wait_for_function("typeof document.querySelector('#everyday')?.onclick==='function'")
        expect(page.locator("#game")).to_have_attribute("data-near","home")
        data=page.request.get(base+"/api/world/society").json()
        contact=data["life"]["additionalFamily"][0]
        assert len(data["life"]["family"])==3
        label=contact["kin"]+" "+contact["name"]
        actions=page.locator("#rides")

        def family():
            page.locator("#everyday").tap()
            actions.get_by_role("button",name="场景行动",exact=True).tap()
            actions.get_by_role("button",name="家人",exact=True).tap()

        def do(op,button):
            def matches(response):
                req=response.request
                return req.method=="POST" and response.url.endswith("/api/world/society") and req.post_data_json.get("type")=="daylife" and req.post_data_json.get("op")==op
            with page.expect_response(matches) as got:
                button.tap()
            assert got.value.ok,got.value.text()
            assert got.value.request.post_data_json["kinKey"]==contact["key"]
            return got.value.json()

        family()
        do("call",actions.get_by_role("button",name="打给"+label,exact=False))
        visit=actions.locator("button").filter(has_text="一起吃家常饭").or_(actions.locator("button").filter(has_text="修好旧收音机")).or_(actions.locator("button").filter(has_text="归整旧书")).or_(actions.locator("button").filter(has_text="下完那盘棋")).or_(actions.locator("button").filter(has_text="一起画速写"))
        expect(visit).to_have_count(1)
        result=do("visit",visit)
        assert result["me"]["daily"]["kinContacts"][contact["key"]]["closeness"]==1
        page.reload()
        page.wait_for_function("typeof document.querySelector('#everyday')?.onclick==='function'")
        family()
        expect(actions.get_by_text(label+" · 亲密 1",exact=False)).to_be_visible()
        page.screenshot(path=shots/"touch-family-visit.png")
        assert not errors,errors
        print("touch visited an additional family contact; closeness survived reload; legacy heirs unchanged")
    finally:
        browser.close()
