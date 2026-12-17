"""Follow a neighborhood kitchen through the actual city panel in a fresh test world."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = os.environ["CITY_URL"]
shots = Path(os.getenv("LIFE_DIR", "/tmp/xile-community-shots"))
shots.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    try:
        member = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
        observer = browser.new_page(viewport={"width": 1240, "height": 820})
        errors = []
        for page in (member, observer):
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(base+"/life", wait_until="domcontentloaded")
            page.get_by_role("link", name="走进银杏路").click()

        def tap(page, item):
            item.tap() if page == member else item.click()

        def panel_for(page):
            panel = page.locator("#society")
            tab = panel.get_by_role("button", name="街坊", exact=True, include_hidden=True)
            expect(tab).to_be_attached()
            tap(page, page.locator("#civic"))
            expect(panel).to_be_visible()
            tap(page, tab)
            expect(panel.get_by_text("我想发起活动", exact=True)).to_be_visible()
            return panel

        def post(page, button, kind):
            def matches(response):
                request = response.request
                return request.method == "POST" and response.url.endswith("/api/world/society") and request.post_data_json.get("type") == kind
            with page.expect_response(matches) as reply:
                tap(page, button)
            assert reply.value.ok, reply.value.text()
            return reply.value.json()

        left = panel_for(member)
        post(member, left.get_by_role("button", name="夜班食堂", exact=True), "organize")
        kitchen = left.locator("article").filter(has_text="夜班食堂 ·").filter(has_text="联络")
        post(member, kitchen.get_by_role("button", name="当志愿者", exact=True), "volunteer")
        tap(member, left.get_by_role("button", name="市集", exact=True))
        bakery = left.locator("article").filter(has_text="营养餐 · 余").first
        for i in range(3):
            response = post(member, bakery.get_by_role("button", name="购买 ·"), "shop")
            assert response["me"]["bag"]["6"] == i + 1
        tap(member, left.get_by_role("button", name="街坊", exact=True))
        for _ in range(3):
            outcome = post(member, kitchen.get_by_role("button", name="捐一份餐", exact=True), "donate")
        assert outcome["me"]["bag"]["6"] == 0
        assert outcome["me"]["communityHistory"][0]["points"] == 7
        expect(left.get_by_text("我的社区参与", exact=True)).to_be_visible()
        expect(left.get_by_text("我的贡献 7 点（含志愿服务）", exact=False)).to_be_visible()
        member.screenshot(path=shots/"touch-community-receipt.png")
        member.reload()
        expect(panel_for(member).get_by_text("我的贡献 7 点（含志愿服务）", exact=False)).to_be_visible()
        right = panel_for(observer)
        expect(right.get_by_text("夜班食堂 · 完成", exact=True)).to_be_visible()
        expect(right.get_by_text("我的社区参与", exact=True)).to_have_count(0)
        observer.screenshot(path=shots/"desktop-public-kitchen.png")
        right.get_by_role("button", name="三城", exact=True).click()
        notice=right.locator("article").filter(has_text="喜乐城社区公告")
        expect(notice.get_by_text("来源：街坊议事登记", exact=False)).to_be_visible()
        expect(notice.get_by_text("夜班食堂 · 已完成", exact=False)).to_be_visible()
        expect(notice.get_by_text("我的贡献", exact=False)).to_have_count(0)
        observer.screenshot(path=shots/"desktop-local-bulletin.png")
        assert not errors, errors
        print("touch volunteer receipt survives reload; separate desktop sees sourced local bulletin only", flush=True)
    finally:
        browser.close()
