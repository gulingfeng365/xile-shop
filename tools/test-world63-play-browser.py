"""Compiled 63-city play fixture: new local account, actual UI purchase, replay and reload."""
import json
import os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import expect, sync_playwright

base=os.environ["CITY_URL"]
assert urlparse(base).hostname=="127.0.0.1"
paused=os.getenv("WORLD63_FIXTURE_PAUSED")=="1"
endpoint="/api/world/world63/society"
out=Path("/tmp/xile63-liveplay-screens")
out.mkdir(exist_ok=True,parents=True)

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ["CHROMIUM_PATH"],args=["--no-sandbox"])
    for mobile in ((True,) if paused else (True,False)):
        with browser.new_context(has_touch=mobile,is_mobile=mobile,viewport={"width":390,"height":844} if mobile else {"width":1240,"height":850}) as context:
            context.route("**/*",lambda r:r.continue_() if r.request.url.startswith(base+"/") else r.abort())
            page=context.new_page()
            requested,errors=[],[]
            page.on("request",lambda r:requested.append(r.url))
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.set_default_timeout(25000)
            anonymous=context.request.get(base+"/open-world")
            assert anonymous.status==401
            response=page.goto(base+"/fixture-login",wait_until="domcontentloaded")
            assert response.headers.get("x-city2d-version")=="world63-play-fixture-r1"
            expect(page.locator("html")).to_have_attribute("data-nation","63")
            page.wait_for_selector("#game[data-near=home]",timeout=30000)
            def press(node):
                node.tap() if mobile else node.click()
            def read():
                return page.evaluate("""async path=>{
                  const r=await fetch(path,{headers:{'X-Xile-Map-Mode':'national-63'}});
                  return [r.status,await r.json()];
                }""",endpoint)
            def post(payload):
                return page.evaluate("""async ({path,payload})=>{
                  const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify(payload)});
                  return [r.status,await r.json()];
                }""",dict(path=endpoint,payload=payload))
            status,before=read()
            assert status==200 and before["account"]["deposit"]==2000 and not before["me"]["bag"].get("6"),(status,before.get('error'))
            assert before["preview"] is True and before["paused"] is paused
            press(page.locator("#civic"))
            panel=page.locator("#society")
            press(panel.get_by_role("button",name="市集",exact=True))
            meal=panel.locator("article").filter(has_text="营养餐 · 余").first
            purchase=meal.get_by_role("button",name="购买 ·",exact=False)
            expect(purchase).to_be_visible()
            if paused:
                expect(purchase).to_be_disabled()
                status,_=post({"type":"shop","firm":6,"price":18,"request":"isolated-paused-purchase"})
                assert status==409,status
                _,after=read()
                assert after["account"]["deposit"]==2000 and not after["me"]["bag"].get("6") and not after["ledger"]
            else:
                with page.expect_response(lambda r:r.url.split("?")[0].endswith(endpoint) and r.request.method=="POST" and r.request.post_data_json.get("type")=="shop") as res:
                    press(purchase)
                assert res.value.ok,res.value.text()
                body=res.value.json()
                payload=res.value.request.post_data_json
                assert payload["firm"]==6
                assert body["account"]["deposit"]==before["account"]["deposit"]-payload["price"]
                assert body["me"]["bag"]["6"]==1
                status,again=post(payload)
                assert status==200 and again["replay"] is True
                assert again["account"]["deposit"]==body["account"]["deposit"] and again["me"]["bag"]["6"]==1
                page.reload(wait_until="domcontentloaded")
                page.wait_for_selector("#game[data-near=home]",timeout=30000)
                _,after=read()
                assert after["account"]["deposit"]==body["account"]["deposit"] and after["me"]["bag"]["6"]==1
                press(page.locator("#civic"))
                expect(panel.locator("output")).to_contain_text(str(body["account"]["deposit"]))
            assert not errors,errors
            assert not any(urlparse(u).path.startswith("/api/world/society") or urlparse(u).path.startswith("/city2d") for u in requested),requested
            page.screenshot(path=out/(("touch" if mobile else "desktop")+("-paused" if paused else "-purchase")+".png"))
            print("touch" if mobile else "desktop","pause blocks writes" if paused else "UI purchase, reload and idempotent replay",flush=True)
    browser.close()
