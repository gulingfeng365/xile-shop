"""Drive independent preview sessions, intercepting every request locally."""
import json
import os
from pathlib import Path
from subprocess import Popen, PIPE
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
url = 'http://fixture.invalid/development/society/origin-enrollment.html'


def simulate(browser, process):
    def open_page(actor):
        page = browser.new_page(viewport={'width': 390, 'height': 844})
        page.set_default_timeout(6000)

        def handle(route):
            req = route.request
            path = urlsplit(req.url)
            if path.hostname != 'fixture.invalid':
                return route.abort()
            if path.path == '/development/society/preview-enrollment':
                process.stdin.write(json.dumps(dict(session=actor, method=req.method, body=req.post_data)) + '\n')
                process.stdin.flush()
                status, body = json.loads(process.stdout.readline())
                return route.fulfill(status=status, json=body)
            resource = (root / path.path.lstrip('/')).resolve()
            if not resource.is_relative_to(root) or resource.suffix not in {'.html', '.js', '.mjs'}:
                return route.abort()
            mime = 'text/html' if resource.suffix == '.html' else 'text/javascript'
            route.fulfill(path=resource, content_type=mime + '; charset=utf-8')

        page.route('**/*', handle)
        page.goto(url)
        expect(page.locator('form')).to_be_visible()
        for field in page.locator('select').all():
            field.select_option(index=1)
        expect(page.locator('#choices output')).to_contain_text('剩余 0 点')
        return page

    def submit(page, fitness):
        button = page.locator('form button')
        page.get_by_label('体魄').fill(str(fitness))
        expect(button).to_be_disabled()
        page.get_by_label('敏捷').fill(str(12 - fitness))
        expect(button).to_be_enabled()
        button.click()

    def receipt(page, fitness):
        expect(page.locator('#status')).to_contain_text('登记完成')
        expect(page.locator('#receipt')).to_contain_text('体魄 ' + str(fitness))
        page.locator('#receipt summary').click()
        expect(page.locator('.floor [aria-current]')).to_have_count(1)
        room = page.locator('.floor [aria-current]').inner_text()
        expect(page.locator('#receipt p').first).to_contain_text(room + '室')
        expect(page.locator('#receipt summary')).to_contain_text('共 ' + str(page.locator('.floor span').count()) + ' 户')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        return page.locator('#receipt p').first.inner_text()

    homes = []
    for actor in ('first', 'second'):
        page = open_page(actor)
        submit(page, 7)
        address = receipt(page, 7)
        page.reload()
        assert receipt(page, 7) == address
        homes.append(address)
        page.close()
    assert homes[0] != homes[1] and homes[0].split(' · ')[0] == homes[1].split(' · ')[0]
    first = open_page('twinA')
    submit(first, 8)
    expect(first.locator('#status')).to_contain_text('等待同胎成员')
    first.reload()
    expect(first.get_by_label('体魄')).to_have_value('8')
    expect(first.locator('#choices output')).to_contain_text('剩余 0 点')
    second = open_page('twinB')
    submit(second, 5)
    address = receipt(second, 5)
    first.locator('#refresh').click()
    assert receipt(first, 8) == address and address not in homes
    print('Verified individual and twin enrollment:', *homes, address)


if __name__ == '__main__':
    with Popen(['node', 'tools/city2d-origin-enrollment-fixture.mjs'], cwd=root,
               env={**os.environ, 'CITY_NATIONAL': '1'}, stdin=PIPE, stdout=PIPE, text=True) as process:
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
                try:
                    simulate(browser, process)
                finally:
                    browser.close()
        finally:
            process.stdin.close()
            process.wait(timeout=5)
