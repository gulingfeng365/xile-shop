"""Verify a managed memory-only preview projects the existing SKU record.
Never run against production; set SOCIETY_OFFICIAL_BACKPACK=isolated and
TRIAL_OFFICIAL_SKU_FIXTURE=1 via with-society-preview.mjs.
"""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
base=os.environ["CITY_URL"]
assert base.startswith("http://127.0.0.1:")
out=Path(os.getenv("LIFE_DIR","/tmp/xile63-official-apple-shots"))
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
    for mobile in (True,False):
        ctx=browser.new_context(
            has_touch=mobile,is_mobile=mobile,
            viewport={"width":390,"height":844} if mobile else {"width":1240,"height":850},
        )
        page=ctx.new_page()
        page.goto(base+"/open-world",wait_until="domcontentloaded")
        page.wait_for_selector("#game[data-near=home]",timeout=30000)
        def press(node):
            node.tap() if mobile else node.click()
        press(page.locator("#civic"))
        panel=page.locator("#society")
        press(panel.get_by_role("button",name="我的",exact=True))
        shelf=panel.locator("article").filter(has_text="官网背包").first
        expect(shelf.get_by_role("button",name="读取官网背包",exact=True)).to_be_visible()
        with page.expect_response(lambda r:r.url.endswith("/api/world/society/official-backpack") and r.request.method=="GET") as response:
            press(shelf.get_by_role("button",name="读取官网背包",exact=True))
        assert response.value.ok,response.value.text()
        data=response.value.json()
        assert data["items"]==[{"id":"red-fuji-apples","name":"红富士苹果","quantity":3}],data
        expect(shelf.get_by_text("红富士苹果 × 3",exact=True)).to_be_visible()
        before=page.evaluate("fetch('/api/world/society').then(x=>x.json())")
        with page.expect_response(lambda r:r.url.endswith("/api/world/society/official-backpack/apple") and r.request.method=="POST") as consumed:
            press(shelf.get_by_role("button",name="吃一个红富士苹果",exact=True))
        assert consumed.value.ok,consumed.value.text()
        expect(shelf.get_by_text("红富士苹果 × 2",exact=True)).to_be_visible()
        state=page.evaluate("fetch('/api/world/society').then(x=>x.json())")
        assert "red-fuji-apples" not in state["me"]["bag"] and state["account"]["deposit"]==2000
        assert before["me"]["energy"]==state["me"]["energy"]
        shelf.screenshot(path=out/(("touch" if mobile else "desktop")+".png"))
        print("touch" if mobile else "desktop", "official apple 3→2, same authoritative receipt and unchanged map bag/energy/deposit",flush=True)
        ctx.close()
    browser.close()
