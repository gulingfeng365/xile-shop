"""Exercise the existing counter with synthetic shop snapshots and no network."""

import os
from pathlib import Path
import re
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


SITE = Path(__file__).resolve().parents[2] / 'site'
COUNTER = Path(os.environ.get('XILE_FOOD_COUNTER_ASSET', SITE / 'city2d-enterprise.js'))
ORIGIN = 'http://commerce-fixture.invalid'
MARKUP = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<dialog open id="modal"><h1 id="title"></h1><div id="note"></div><div id="actions"></div></dialog>
<script type="module">
import {shopCounter} from '/city2d-enterprise.js';
const el = id => document.getElementById(id);
const door = 'test-food-counter';
const owner = new URL(location.href).searchParams.has('owner');
const shop = {number: '样例经营许可', mine: owner, open: true, stock: 0, cash: 48,
  sales: 0, price: 18, journal: []};
const packet = {now: 1000, account: {deposit: 100}, enterprises: {[door]: shop}, me: {history: ['回执']}};
const clock = {protocol: 'world63-dual-phase-v1', worldMs: 1000, motionMs: 50,
  revision: 1, rate: 1.5, paused: false};
window.commands = [];
window.deliver = () => {
  shop.stock = 6;
  delete shop.delivery;
};
const society = {
  tradeSnapshot: () => packet,
  enterpriseDeliveryClock: () => ({clock, accepted: true, hidden: false, receivedAt: performance.now()}),
  async compete(action) {
    window.commands.push(action ?? 'refresh');
    if (action?.op === 'order') {
      shop.cash -= 48;
      shop.delivery = {source: '现有面包房', carrier: '货运站', km: 3, due: 5000};
    }
    return packet;
  }
};
shopCounter({id: door, kind: 1, society, title: el('title'), body: el('note'),
  actions: el('actions'), modal: el('modal'), button(label, activate) {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = activate;
    return button;
  }});
</script></html>'''


def serve(route):
    url = urlsplit(route.request.url)
    if url.netloc != 'commerce-fixture.invalid':
        route.abort()
    elif url.path == '/':
        route.fulfill(content_type='text/html; charset=utf-8', body=MARKUP)
    elif re.fullmatch(r'/[\w.-]+\.js', url.path):
        path = COUNTER if url.path == '/city2d-enterprise.js' else SITE / url.path[1:]
        route.fulfill(content_type='text/javascript; charset=utf-8', body=path.read_bytes())
    else:
        route.abort()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    for width in [390, 1280]:
        page = browser.new_page(viewport={'width': width, 'height': 760})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('**/*', serve)
        page.goto(ORIGIN)
        expect(page.get_by_text('当前已售罄。', exact=False)).to_be_visible()
        expect(page.get_by_role('button', name=re.compile('进货|购买'))).to_have_count(0)
        assert page.evaluate('commands') == []

        page.goto(ORIGIN + '/?owner')
        page.get_by_role('button', name=re.compile('进货 6 份')).click()
        expect(page.get_by_text('补货在途', exact=False)).to_be_visible()
        expect(page.get_by_text('库存 0 份', exact=False)).to_be_visible()
        expect(page.get_by_role('button', name=re.compile('进货|购买'))).to_have_count(0)
        if COUNTER != SITE / 'city2d-enterprise.js':
            expect(page.get_by_text('现实时间', exact=False)).to_be_visible()
        page.evaluate('deliver()')
        expect(page.get_by_text('库存 0 份', exact=False)).to_be_visible()
        page.get_by_role('button', name='刷新账目').click()
        expect(page.get_by_text('低库存 · 余 6 份。', exact=False)).to_be_visible()
        expect(page.get_by_text('进货差 48 元', exact=False)).to_be_visible()
        expect(page.get_by_role('button', name=re.compile('购买简餐'))).to_be_visible()
        assert page.evaluate('commands.map(row => row.op ?? row)') == ['order', 'refresh']
        assert not errors, errors
        page.close()
        print(f'{width}px: sold out -> dispatch -> server refresh -> sellable')
    browser.close()
