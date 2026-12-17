"""Namespaced compiled package smoke. Ticket HTTP is a read-only test response."""
import os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import expect, sync_playwright

base=os.environ["CITY_URL"]
assert urlparse(base).hostname=="127.0.0.1"
out=Path(os.getenv("LIFE_DIR","/tmp/xile63-auth-pack-shots"))
out.mkdir(exist_ok=True,parents=True)

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
    for touch in (True,False):
        with browser.new_context(
            has_touch=touch,is_mobile=touch,
            viewport={"width":390,"height":844} if touch else {"width":1240,"height":850},
        ) as context:
            context.route("**/*",lambda route:route.continue_() if route.request.url.startswith(base+"/") else route.abort())
            page=context.new_page()
            errors,requests=[],[]
            page.on("pageerror",lambda error:errors.append(str(error)))
            page.on("request",lambda request:requests.append(request.url))
            page.set_default_timeout(20000)
            assert context.request.get(base+"/open-world").status==401
            response=page.goto(base+"/fixture-login",wait_until="domcontentloaded")
            assert response.headers.get("x-city2d-version")=="world63-auth-r1"
            expect(page.locator("html")).to_have_attribute("data-nation","63")
            game=page.locator("#game")
            page.wait_for_selector("#game[data-near=home]",timeout=30000)
            def press(node):
                node.tap() if touch else node.click()
            press(page.locator("#civic"))
            expect(page.locator("#society output")).to_contain_text("只读 · 原耽银行 · 1982")
            expect(page.locator("#society output")).to_contain_text("1995")
            press(page.locator("#society form button").first)
            before=game.get_attribute("data-x")
            page.keyboard.down("ArrowRight")
            page.wait_for_timeout(700)
            page.keyboard.up("ArrowRight")
            page.wait_for_function("previous=>game.dataset.x!==previous",arg=before)
            press(page.locator("#mobility"))
            press(page.get_by_role("button",name="四站班表",exact=True))
            frame=page.frame_locator("#worldTransitFrame")
            expect(frame.get_by_role("heading",name="我的行程",exact=True)).to_be_visible()
            expect(frame.get_by_text("1995/01/01 · 游戏历 UTC+8")).to_be_visible()
            expect(frame.get_by_role("button",name="取消全程预留")).to_have_count(0)
            expect(frame.get_by_role("button",name="预留并自动乘车")).to_have_count(0)
            evidence=context.request.get(base+"/fixture-evidence").json()
            assert evidence["transportGets"]>0 and evidence["protocolWrites"]==evidence["places"]==evidence["receipts"]==0,evidence
            assert evidence["version"]==7 and evidence["balance"]==1982,evidence
            assert not any(urlparse(u).path.startswith("/city2d") for u in requests),requests
            assert not errors,errors
            page.screenshot(path=out/(("touch" if touch else "desktop")+".png"))
            print("touch" if touch else "desktop","namespaced compiled map and same-host read panel; no writes",flush=True)
    with browser.new_context(viewport={"width":390,"height":844},has_touch=True,is_mobile=True) as context:
        context.route("**/*",lambda route:route.continue_() if route.request.url.startswith(base+"/") else route.abort())
        page=context.new_page()
        page.goto(base+"/fixture-login-new",wait_until="domcontentloaded")
        page.wait_for_selector("#game[data-near=home]",timeout=30000)
        page.locator("#civic").tap()
        expect(page.locator("#society output")).to_contain_text("正式登录 · 暂无地图存档 · 未开银行账户")
        info=page.evaluate("fetch('/api/world/society').then(r=>r.json())")
        assert info["admission"]=="new-player" and info["account"] is None and "me" not in info,info
        assert info["calendar"]["localIso"]=="1995-01-01T00:00:00.000+08:00"
        evidence=context.request.get(base+"/fixture-evidence").json()
        assert evidence["version"]==7 and evidence["balance"]==1982
        assert evidence["protocolWrites"]==evidence["places"]==evidence["receipts"]==0,evidence
        page.screenshot(path=out/"new-blank-account.png")
        print("new user authenticates, no legacy or preview identity, no bank or map save invented",flush=True)
    browser.close()
