"""Write and intentionally publish a sample from a real isolated city page."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = os.environ["CITY_URL"]
shots = Path(os.getenv("LIFE_DIR", "/tmp/xile-culture-shots"))
shots.mkdir(parents=True, exist_ok=True)
title = "下雨以前"
sample = "门前的雨还没落下。\n<strong>这里只是文字。</strong>"

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    try:
        writer = browser.new_page(viewport={"width": 1240, "height": 820})
        reader = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
        errors = []
        writer.on("pageerror", lambda e: errors.append(str(e)))
        reader.on("pageerror", lambda e: errors.append(str(e)))

        def enter(page):
            page.goto(base + "/life", wait_until="domcontentloaded")
            page.get_by_role("link", name="走进银杏路").click()
            page.wait_for_function("typeof document.querySelector('#everyday')?.onclick === 'function'")
            expect(page.locator("#civic")).to_have_text("城市生活")

        def open_shelf(page):
            tap = page == reader
            press = lambda item: item.tap() if tap else item.click()
            panel = page.locator("#rides")
            press(page.locator("#everyday"))
            press(panel.get_by_role("button", name="场景行动", exact=True))
            press(panel.get_by_role("button", name="创作与阅读", exact=True))
            return panel

        enter(writer)
        work = open_shelf(writer)
        work.get_by_role("button", name="写新作品").click()
        work.get_by_label("标题").fill(title)
        work.get_by_label("笔名").fill("银杏西窗")
        work.get_by_label("正文").fill(sample)
        work.get_by_role("button", name="保存为私密手稿").click()
        draft = work.get_by_role("button", name=title+" · 第 1 版", exact=True)
        expect(draft).to_be_visible()

        enter(reader)
        shelf = open_shelf(reader)
        expect(shelf.get_by_text("暂时没有作品")).to_be_visible()
        expect(shelf.get_by_text(title)).to_have_count(0)

        draft.click()
        publish = work.get_by_role("button", name="发布已保存的版本")
        expect(publish).to_be_disabled()
        work.get_by_role("checkbox").check()
        expect(publish).to_be_enabled()
        publish.click()
        expect(work.get_by_role("button", name=title+" · 银杏西窗")).to_be_visible()
        writer.screenshot(path=shots/"desktop-published.png")

        reader.reload()
        reader.wait_for_function("typeof document.querySelector('#everyday')?.onclick === 'function'")
        shelf = open_shelf(reader)
        shelf.get_by_role("button", name=title+" · 银杏西窗").tap()
        expect(shelf.get_by_text("<strong>这里只是文字。</strong>", exact=False)).to_be_visible()
        expect(shelf.locator("p strong")).to_have_count(0)
        shelf.get_by_role("button", name="收藏此版本", exact=True).tap()
        expect(shelf.get_by_text("收藏 · 1 位读者", exact=True)).to_be_visible()
        shelf.get_by_role("button", name="回到阅览架", exact=True).tap()
        expect(shelf.get_by_role("button", name="已收藏 · "+title, exact=True)).to_be_visible()
        reader.reload()
        reader.wait_for_function("typeof document.querySelector('#everyday')?.onclick === 'function'")
        shelf = open_shelf(reader)
        shelf.get_by_role("button", name="已收藏 · "+title, exact=True).tap()
        expect(shelf.get_by_role("button", name="取消收藏", exact=True)).to_be_visible()
        reader.screenshot(path=shots/"touch-bookmark.png")
        assert not errors, errors
        print("desktop authored privately and published with consent; touch read and bookmark survived refresh", flush=True)
    finally:
        browser.close()
