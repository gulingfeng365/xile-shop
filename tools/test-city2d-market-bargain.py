"""Real private bargaining between desktop seller and touch buyer, fresh SQLite."""
import os
from pathlib import Path
from playwright.sync_api import expect,sync_playwright

base=os.environ["CITY_URL"]
shots=Path(os.getenv("LIFE_DIR","/tmp/xile-market-bargain-shots"))
shots.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
    try:
        seller=browser.new_page(viewport={"width":1240,"height":820})
        buyer=browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True)
        errors=[]
        for who in (seller,buyer):
            who.on("pageerror",lambda e:errors.append(str(e)))
            who.goto(base+"/life",wait_until="domcontentloaded")
            who.get_by_role("link",name="走进银杏路").click()
        def press(who,b):
            b.tap() if who==buyer else b.click()
        def market(who):
            panel=who.locator("#society")
            tab=panel.get_by_role("button",name="市集",exact=True,include_hidden=True)
            expect(tab).to_be_attached()
            press(who,who.locator("#civic"))
            expect(panel).to_be_visible()
            press(who,tab)
            expect(panel.get_by_role("heading",name="玩家挂单",exact=True)).to_be_visible()
            return panel
        def post(who,b,kind):
            def match(r):
                req=r.request
                return req.method=="POST" and r.url.endswith("/api/world/society") and req.post_data_json.get("type")==kind
            with who.expect_response(match) as received:
                press(who,b)
            assert received.value.ok,received.value.text()
            return received.value.json()

        a=market(seller)
        stock=post(seller,a.locator("article").filter(has_text="营养餐 · 余").first.get_by_role("button",name="购买 ·"),"shop")
        a.get_by_role("spinbutton",name="挂单单价").fill("125")
        listing=post(seller,a.get_by_role("button",name="上架一份"),"sell")
        sale=listing["me"]["offer"]["id"]
        b=market(buyer)
        b.get_by_role("spinbutton",name=f"挂单 {sale} 的还价单价",exact=True).fill("82")
        quoted=post(buyer,b.get_by_role("button",name="提交还价",exact=True),"offerBargain")
        assert quoted["account"]["deposit"]==2000
        expect(b.get_by_text("我的还价 82 元",exact=False)).to_be_visible()
        seller.reload()
        a=market(seller)
        accepted=post(seller,a.get_by_role("button",name="同意 82 元还价",exact=True),"acceptBargain")
        assert accepted["account"]["deposit"]==stock["account"]["deposit"]
        seller.screenshot(path=shots/"desktop-private-bargain.png")
        buyer.reload()
        b=market(buyer)
        assert buyer.request.get(base+"/api/world/society").json()["account"]["deposit"]==2000
        sale_result=post(buyer,b.get_by_role("button",name="按议价 82 元买下",exact=True),"purchase")
        assert sale_result["me"]["bag"]["6"]==1
        assert sale_result["account"]["deposit"]==1918
        assert seller.request.get(base+"/api/world/society").json()["account"]["deposit"]==stock["account"]["deposit"]+82
        expect(b.get_by_text("营养餐 × 1",exact=True)).to_be_visible()
        buyer.screenshot(path=shots/"touch-negotiated-purchase.png")
        assert not errors,errors
        print("desktop accepted private price; touch buyer confirmed once and exact negotiated settlement followed")
    finally:
        browser.close()
