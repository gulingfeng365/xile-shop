"""Verify actual school activity in separate touch and desktop preview sessions."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out = Path(os.environ.get('LIFE_DIR', '/tmp/xile-coursework-shots'))
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), args=['--no-sandbox'])
    desktop = browser.new_page(viewport={'width': 1280, 'height': 844})
    touch = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    try:
        def school_panel(page, tap=False):
            page.goto(os.environ['CITY_URL'] + '/open-world')
            dlg = page.locator('#society')
            activate(page.locator('#civic'), tap)
            activate(dlg.get_by_text('学业', exact=True), tap)
            activate(dlg.get_by_role('button', name='孩子', exact=True), tap)
            return dlg
        def activate(node, tap):
            (node.tap if tap else node.click)()
        dlg = school_panel(touch, True)
        activate(dlg.get_by_text('登记入学', exact=True).last, True)
        activate(dlg.get_by_text('辅导功课', exact=True), True)
        activate(dlg.get_by_text('学业活动记录', exact=True), True)
        expect(dlg.get_by_text('复习 1 次', exact=False)).to_be_visible()
        touch.screenshot(path=out / 'touch-coursework.png')
        dlg = school_panel(touch, True)
        activate(dlg.get_by_text('学业活动记录', exact=True), True)
        expect(dlg.get_by_text('复习 1 次', exact=False)).to_be_visible()
        other = school_panel(desktop)
        expect(other.get_by_text('学业活动记录', exact=True)).to_have_count(0)
        expect(other.get_by_text('登记入学', exact=True).first).to_be_visible()
        desktop.screenshot(path=out / 'desktop-separate-account.png')
        print('touch completed and preserved practice log; separate desktop has no enrolment or activity')
    finally:
        browser.close()
