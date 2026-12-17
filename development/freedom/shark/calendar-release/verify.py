import os
from playwright.sync_api import sync_playwright, expect
base=os.environ["CITY_URL"]
assert base.startswith("http://127.0.0.1:")
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ["CHROMIUM_PATH"],args=["--no-sandbox"])
    for touch in (True,False):
        x=b.new_context(has_touch=touch,is_mobile=touch,viewport={"width":390,"height":844} if touch else {"width":1240,"height":800})
        x.route("**/*",lambda route:route.continue_() if route.request.url.startswith(base+"/") else route.abort())
        tab=x.new_page()
        tab.goto(base+"/transit")
        expect(tab.locator("#date")).to_have_text("1995/01/01 · 游戏历 UTC+8",timeout=12000)
        expect(tab.locator("#hour")).to_have_text("00:00")
        expect(tab.locator("#clock-speed")).to_have_text("游戏时间已暂停")
        expect(tab.get_by_text("00:10 – 00:20")).to_be_visible()
        tab.screenshot(path="/tmp/xile-calendar-ship/"+("touch" if touch else "desktop")+".png")
        x.close()
    b.close()
