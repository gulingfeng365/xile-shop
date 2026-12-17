"""Make a real neighborhood appointment, then check the private agenda UI."""
import os
from pathlib import Path
from time import monotonic,sleep
from playwright.sync_api import expect, sync_playwright

base=os.environ["CITY_URL"]
shots=Path(os.getenv("LIFE_DIR","/tmp/xile-personal-agenda-shots"))
shots.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
    try:
        mobile=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
        guest=browser.new_page(viewport={"width":1240,"height":820})
        errs=[]
        for page in (mobile,guest):
            page.on("pageerror",lambda error:errs.append(str(error)))
            page.goto(base+"/life",wait_until="domcontentloaded")
            page.get_by_role("link",name="走进银杏路").click()
            page.wait_for_function("typeof document.querySelector('#everyday')?.onclick==='function'")
        actor=None
        def meet():
            mobile.locator("#everyday").tap()
            rides=mobile.locator("#rides")
            picker=rides.locator("select")
            who=actor or picker.locator('option[value^="ginkgo-"]').first.get_attribute("value")
            picker.select_option(who)
            rides.get_by_role("button",name="行程与邀约",exact=True).tap()
            return rides,who
        def topic(rides,title,index):
            def matches(r):
                req=r.request
                return '/api/world/society' in r.url and req.method=="POST" and req.post_data_json.get("type")=="outing" and req.post_data_json.get("op")=="topic" and req.post_data_json.get("index")==index
            with mobile.expect_response(matches) as answer:
                rides.get_by_role("button",name=title,exact=True).tap()
            assert answer.value.ok,answer.value.text()
            data=answer.value.json()
            expect(mobile.locator("#rides")).to_be_hidden()
            if index!=4:
                until=max(data["now"]+250000,data.get("routines",{}).get(actor,{}).get("until",0)+50000)
                deadline=monotonic()+12
                while monotonic()<deadline:
                    state=mobile.request.get(base+"/api/world/society").json()
                    if state["now"]>=until and state.get("routines",{}).get(actor,{}).get("until",0)<state["now"]:
                        break
                    sleep(.45)
                else:
                    raise AssertionError("NPC's actual game-time commitment did not expire")
            return data

        rides,actor=meet()
        topic(rides,"最近在忙什么？",0)
        rides,_=meet()
        topic(rides,"交换联系方式",3)
        rides,_=meet()
        booked=topic(rides,"约下次见面",4)
        appointment=booked["reunions"]["entries"][0]

        def check(page,press):
            panel=page.locator("#society")
            tab=panel.get_by_role("button",name="我的",exact=True,include_hidden=True)
            expect(tab).to_be_attached()
            press(page.locator("#civic"))
            expect(panel).to_be_visible()
            press(tab)
            return panel.locator("article").filter(has_text="我的安排").first

        mobile.reload()
        estimate=check(mobile,lambda b:b.tap())
        expect(estimate.get_by_text(appointment["name"]+"的约见",exact=False)).to_be_visible()
        mobile.screenshot(path=shots/"touch-personal-agenda.png")
        expect(check(guest,lambda b:b.click()).get_by_text("目前没有待办安排。",exact=True)).to_be_visible()
        assert not errs,errs
        print("real touch visit scheduled in the neighborhood; private agenda survives reload; other desktop receives no entry")
    finally:
        browser.close()
