"""Read-only synthetic receipt, no production connection."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1] / 'site'
home = dict(x=7894172, y=8325628, city=0, ward=0, door='road-963460497',
            floor=4, room='401', home='road-963460497#401', cost=3, remaining=0)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    page = browser.new_page(viewport={'width': 360, 'height': 740})
    page.set_default_timeout(5000)
    writes = []

    def handle(route):
        req = route.request
        path = urlsplit(req.url)
        if req.method != 'GET':
            writes.append(req.method)
            return route.abort()
        if path.hostname != 'fixture.invalid':
            return route.abort()
        if path.path == '/birth':
            if path.query == 'status':
                return route.fulfill(json={'home': home})
            return route.fulfill(content_type='text/html', body="""<!doctype html>
            <html lang="zh-CN" data-nation="63"><meta charset="utf-8">
            <section></section><p role="status"></p>
            <script type="module" src="/city2d-birth-trial.js"></script>""")
        f = root / Path(path.path).name
        if not f.is_file() or f.suffix not in {'.js', '.mjs'}:
            return route.abort()
        return route.fulfill(path=f, content_type='text/javascript;charset=utf-8')

    page.route('**/*', handle)
    page.goto('https://fixture.invalid/birth')
    page.locator('summary').click()
    expect(page.locator('summary')).to_contain_text('9 个住宅层 · 共 36 户')
    expect(page.locator('details span')).to_have_count(36)
    expect(page.locator('[aria-current]')).to_have_text('401')
    expect(page.locator('section p')).to_contain_text('杏花旧坊花园32号楼')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    home['room'] = '404'
    page.reload()
    page.locator('summary').click()
    expect(page.locator('details')).to_contain_text('无法核对楼层')
    expect(page.locator('section a')).to_have_attribute('href', '/open-world')
    assert not writes
    browser.close()
