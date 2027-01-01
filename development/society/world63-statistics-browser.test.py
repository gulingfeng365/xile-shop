"""Real owner entry on synthetic memory D1 via stdio. No HTTP listener or live account."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

HERE = Path(__file__).resolve().parent
ORIGIN = 'https://bureau.invalid'
URL = ORIGIN + '/api/world/world63/society?feed=national-statistics'
SNAPS = os.environ.get('STATS_SCREENSHOTS')
SERVER = """
import {createInterface} from 'node:readline';
import {statisticsWebFixture} from './world63-statistics-fixture.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {authorizeWorld63} from './world63-auth-entry.mjs';
import {readClock} from './worker.mjs';
import {buildStatisticsModule} from '../../tools/compose-world63-statistics-main.mjs';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {adapter} from './world63-statistics-cohort-fixture.mjs';
import {captureStatistics} from './world63-statistics-history-owner.mjs';
import {transportDDL} from './world63-statistics-transport-owner.mjs';
const {env,sqlite}=await statisticsWebFixture({partitions:1322});
sqlite.exec(transportDDL.join(';'));
const history=new DatabaseSync(':memory:');
history.exec(readFileSync('world63-statistics-history-candidate.sql','utf8'));
Object.assign(env,{WORLD63_STATISTICS_ARCHIVE:'enabled-v1',XILE_STATISTICS_DB:adapter(history)});
await captureStatistics(env);
sqlite.exec('PRAGMA query_only=ON');
let future;
async function changedWorld(){
  if(!future){
    future=await statisticsWebFixture({partitions:1322,historical:true});
    await future.duty(1,'off-duty',future.scope.worldMs);
    await future.walk(6,[['walk',future.scope.worldMs]]);
    future.clock.calendar.displayInstantMs+=3600000;
    future.clock.calendar.localIso='2026-07-08T10:02:00.000+08:00';
    future.sqlite.exec('PRAGMA query_only=ON');
  }
  return future.env;
}
const app=world63OwnerEntry({});
if(process.env.STATS_PACKED){
  const {source}=await buildStatisticsModule();
  const {fetchNationalStatistics}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  app.fetch=(request,env)=>fetchNationalStatistics(request,env,{authorize:authorizeWorld63,readClock});
}
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
  const {url,headers,advanced}=JSON.parse(line);
  const r=await app.fetch(new Request(url,{headers}),advanced?await changedWorld():env);
  console.log(JSON.stringify({status:r.status,headers:Object.fromEntries(r.headers),body:await r.text()}));
}
sqlite.close();
future?.sqlite.close();
history.close();
"""


def run():
    child = subprocess.Popen(['node', '--input-type=module', '-e', SERVER], cwd=HERE,
                             text=True, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                             env={**os.environ, 'CITY_NATIONAL': '1'})
    errors = []
    requests = []
    fault = False
    stale_part = False
    advanced = False
    expired = False
    pause = False
    held = []

    def serve(route):
        req = route.request
        if req.url == ORIGIN + '/favicon.ico':
            route.fulfill(status=204)
            return
        if req.method != 'GET' or not req.url.startswith(URL):
            errors.append('Unexpected request ' + req.method + ' ' + req.url)
            route.abort()
            return
        requests.append(req.url)
        if pause and 'batch=1' in req.url:
            held.append(route)
            return
        if expired and 'batch=' in req.url:
            route.fulfill(status=403, body='{}', content_type='application/json')
            return
        if stale_part and 'batch=2' in req.url:
            route.fulfill(status=412, body='{}', content_type='application/json')
            return
        if fault:
            route.fulfill(status=503, body='{}', content_type='application/json')
            return
        child.stdin.write(json.dumps({'url': req.url, 'headers': req.all_headers(), 'advanced': advanced}) + '\n')
        child.stdin.flush()
        result = json.loads(child.stdout.readline())
        route.fulfill(**result)

    def screenshot(page, name):
        if SNAPS:
            p = Path(SNAPS)
            p.mkdir(exist_ok=True, parents=True)
            page.screenshot(path=str(p / (name + '.png')), full_page=True)

    def check_width(page):
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert page.locator('.metric').evaluate_all(
            'xs=>xs.every(x=>x.scrollWidth<=x.clientWidth+1)')

    try:
        with sync_playwright() as p, tempfile.TemporaryDirectory() as folder:
            browser = p.chromium.launch(headless=True,
                                        executable_path=os.environ.get('CHROME_BIN') or shutil.which('chromium'))
            context = browser.new_context(viewport={'width': 1440, 'height': 980}, locale='zh-CN',
                                          accept_downloads=True)
            context.add_cookies([{'url': ORIGIN + '/', 'name': '__Host-xile_session',
                                  'value': 'statistics-fixture', 'httpOnly': True, 'secure': True}])
            context.route('**/*', serve)
            page = context.new_page()
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda msg: errors.append(msg.text)
                    if 'Content Security Policy' in msg.text else None)
            page.set_default_timeout(10000)
            page.goto(URL)
            values = page.locator('.metric .big')
            expect(values).to_have_text(['2', '1', '1', '2'], timeout=20000)
            expect(page.locator('tbody tr')).to_have_count(12)
            expect(page.locator('#stamp')).to_contain_text('结算滞后')
            check_width(page)
            expect(page.locator('.modes dt')).to_have_text(['步行', '汽车', '公交', '电车'])
            expect(page.locator('.trends output')).to_contain_text('在岗人数 1 人')
            page.locator('[data-focus=trend-year]').click()
            page.locator('[data-focus=trend-indicator]').select_option('travelled')
            expect(page.locator('.trends output')).to_contain_text('近 24 小时出行 3 人')
            expect(page.locator('.trends circle')).to_have_count(1)
            page.set_viewport_size({'width': 320, 'height': 844})
            check_width(page)
            page.set_viewport_size({'width': 1440, 'height': 980})
            screenshot(page, 'desktop')
            expect(page.locator('tr').filter(has_text='北辰州').locator('td').last).to_have_text('2')
            # A point-in-time count is part of the same response. In this
            # example one walker has already stopped at settlement.
            stored_requests = len(requests)
            page.get_by_text('结算时点', exact=True).click()
            expect(values).to_have_text(['2', '1', '1', '1'])
            expect(page.locator('tr').filter(has_text='北辰州').locator('td').last).to_have_text('1')
            expect(page.locator('[data-focus=period-settlement]')).to_have_attribute('aria-pressed', 'true')
            page.get_by_text('近 1 小时', exact=True).click()
            expect(values).to_have_text(['2', '1', '1', '2'])
            assert stored_requests == len(requests)
            compare = page.locator('[data-focus=compare]')
            compare.click()
            expect(compare).to_have_text('清除对照')
            expect(page.locator('.change')).to_have_text(['与对照持平'] * 4)
            assert stored_requests == len(requests)
            advanced = True
            page.locator('#refresh').click()
            expect(values).to_have_text(['2', '0', '1', '3'], timeout=25000)
            expect(page.locator('.comparison')).to_contain_text('相隔 1 小时')
            expect(page.locator('.change')).to_have_text(['与对照持平', '比对照 −1 人', '与对照持平', '比对照 +1 人'])
            screenshot(page, 'comparison')
            page.set_viewport_size({'width': 320, 'height': 844})
            check_width(page)
            screenshot(page, 'comparison-mobile')
            page.set_viewport_size({'width': 1440, 'height': 980})
            with page.expect_download() as changed:
                page.locator('#export').click()
            differences = Path(folder) / 'comparison.json'
            changed.value.save_as(differences)
            record = json.loads(differences.read_text())
            assert record['comparison']['reference']['asOf']['version'] == 4
            assert record['asOf']['version'] == 5
            assert record['comparison']['changes'] == dict(housed=0, onDuty=-1, commuted=0, travelled=1, moving=1, commuting=0)
            compare.click()
            expect(page.locator('.change')).to_have_count(0)
            compare.click()
            advanced = False
            page.locator('#refresh').click()
            expect(values).to_have_text(['2', '1', '1', '2'])
            expect(compare).to_have_text('设为对照')
            expect(page.locator('.comparison')).to_have_count(0)
            page.locator('[data-focus=view-simulation]').click()
            expect(page.locator('th').last).to_have_text('活动占目标')
            expect(page.locator('.progress em').last).to_have_text('>99.99%')
            expect(page.locator('.coverage-ledger').first.locator('dd')).to_have_text(['599,995 人','5 人','599,995 人'])
            expect(page.locator('.coverage-ledger').last.locator('dd')).to_have_text(['599,995 人','0 人','0 人'])
            page.locator('[data-focus=view-coverage]').click()
            expect(page.locator('th').last).to_have_text('待有效回执')
            expect(page.locator('tr').filter(has_text='北辰州').locator('td').last).to_have_text('0')
            page.locator('[data-focus=view-events]').click()
            page.locator('#events summary').click()
            start = page.locator('[data-focus=count]')
            # Aborting an inflight request must keep the last complete report.
            pause = True
            with page.expect_request(lambda req: 'batch=1' in req.url):
                start.click()
            expect(page.locator('#export')).to_be_disabled()
            page.locator('[data-focus=cancel-count]').click()
            expect(page.locator('.count-box')).to_contain_text('已取消核算')
            expect(page.locator('#export')).to_be_enabled()
            assert len(held) == 1
            held.pop().abort()
            pause = False
            stale_part = True
            start.click()
            expect(page.locator('.count-box')).to_contain_text('已丢弃本轮分批数据', timeout=25000)
            expect(values).to_have_text(['2', '1', '1', '2'])
            expect(page.locator('.batch-done')).to_have_count(0)
            stale_part = False
            start.click()
            expect(page.locator('.batch-done')).to_contain_text('5 批，共 600,000 人', timeout=45000)
            expect(values).to_have_text(['2', '1', '1', '2'])
            expect(page.locator('#auto')).not_to_be_checked()
            stored_requests = len(requests)
            page.get_by_text('结算时点', exact=True).click()
            expect(values).to_have_text(['2', '1', '1', '1'])
            expect(page.locator('.batch-done')).to_contain_text('5 批')
            assert stored_requests == len(requests)
            with page.expect_download() as download:
                page.locator('#export').click()
            counted = Path(folder) / 'counted.json'
            download.value.save_as(counted)
            exported = json.loads(counted.read_text())
            assert exported['batches'] == 5 and exported['events']['covered'] == 600000
            assert exported['displayPeriod'] == 'settlement' and exported['period'] == 'hour'
            assert exported['events']['moving'] == 1 and exported['events']['travelled'] == 2
            assert exported['byArea']['YD-BC']['commuting'] == 1
            assert 'part' not in exported and 'basis' not in exported and 'tag' not in exported
            page.locator('#events summary').click()
            page.locator('#auto').uncheck()
            page.get_by_text('近 24 小时', exact=True).click()
            expect(values).to_have_text(['2', '1', '1', '3'])
            page.get_by_text('全部编号', exact=True).click()
            expect(values).to_have_text(['3', '1', '1', '4'])
            expect(page.locator('.scope')).to_contain_text('25,000,000')
            page.locator('summary').click()
            page.locator('#refresh').click()
            expect(page.locator('#content')).to_have_attribute('aria-busy', 'false')
            expect(page.locator('details')).to_have_attribute('open', '')
            page.locator('summary').click()
            with page.expect_download() as dl:
                page.locator('#export').click()
            out = Path(folder) / 'readback.json'
            dl.value.save_as(out)
            data = json.loads(out.read_text())
            assert data['period'] == 'day' and data['events']['travelled'] == 4
            assert not any(key in out.read_text() for key in ['fixture-', 'windows', 'npc-cid-'])
            for width in [820, 390, 320]:
                page.set_viewport_size({'width': width, 'height': 844})
                check_width(page)
                if width == 390:
                    screenshot(page, 'mobile')
            page.set_viewport_size({'width': 390, 'height': 844})
            compare.click()
            expect(page.locator('.comparison')).to_have_count(1)
            # Just after world creation the saved history is shorter than
            # 24h and grows between settlements. Compare only stocks then.
            advanced = True
            page.locator('#refresh').click()
            expect(page.locator('.comparison')).to_contain_text('时长不同')
            expect(page.locator('.change')).to_have_text(['与对照持平', '比对照 −1 人', '无法比较', '无法比较'])
            page.get_by_text('结算时点', exact=True).click()
            expect(page.locator('.change')).to_have_text(['与对照持平', '比对照 −1 人', '与对照持平', '比对照 +1 人'])
            page.get_by_text('近 24 小时', exact=True).click()
            for area, name in [('YD-BC', '北辰州'), ('YD-BC-01', '北辰市'), ('YD-BC-01-D01', '辰门区')]:
                page.locator('select').first.select_option(area)
                expect(page.locator('h1')).to_have_text(name)
                expect(page.locator('.comparison')).to_have_count(0)
                check_width(page)
            expect(page.locator('table')).to_have_count(0)
            advanced = False
            page.locator('#trail').get_by_text('全国', exact=True).click()
            expect(page.locator('tbody tr')).to_have_count(12)
            page.get_by_text('民生与经济', exact=True).click()
            expect(page.locator('.financial')).to_have_count(12)
            expect(page.locator('.observed-economy .financial')).to_have_count(4)
            expect(page.locator('.observed-economy')).to_contain_text('住宅实查空置率')
            expect(page.locator('#content')).to_contain_text('50%')
            check_width(page)
            page.set_viewport_size({'width': 1280, 'height': 900})
            screenshot(page, 'economy')
            page.go_back()
            expect(values).to_have_text(['3', '1', '1', '4'])
            fault = True
            page.locator('#refresh').click()
            expect(page.locator('#notice')).to_contain_text('暂时无法核验')
            expect(page.locator('#export')).to_be_disabled()
            expect(values).to_have_count(0)
            fault = False
            page.locator('#refresh').click()
            expect(values).to_have_count(4)
            compare.click()
            page.locator('#events summary').click()
            expired = True
            start.click()
            expect(page.locator('#notice')).to_contain_text('会话已失效')
            expect(values).to_have_count(0)
            expect(page.locator('#export')).to_be_disabled()
            expired = False
            page.locator('#refresh').click()
            expect(compare).to_have_text('设为对照')
            expect(page.locator('.comparison')).to_have_count(0)
            if os.environ.get("STATS_ARCHIVE"):
                # Use a local response. The archived page itself must never
                # issue a request, even when changing district or topic.
                snapshot = Path(os.environ["STATS_ARCHIVE"]).read_text()
                before = len(requests)
                page.route('https://archive.invalid/report', lambda r: r.fulfill(
                    status=200, content_type='text/html; charset=utf-8', body=snapshot))
                page.goto('https://archive.invalid/report')
                expect(page.locator('.sample')).to_contain_text('合成数据')
                expect(compare).to_have_count(0)
                expect(values).to_have_text(['2', '1', '1', '2'])
                page.get_by_text('结算时点', exact=True).click()
                expect(values).to_have_text(['2', '1', '1', '1'])
                page.get_by_text('近 1 小时', exact=True).click()
                expect(values).to_have_text(['2', '1', '1', '2'])
                screenshot(page, 'example')
                page.get_by_text('全部编号', exact=True).click()
                page.get_by_text('近 24 小时', exact=True).click()
                expect(values).to_have_text(['3', '1', '1', '4'])
                page.set_viewport_size({'width': 390, 'height': 844})
                check_width(page)
                screenshot(page, 'example-mobile')
                page.locator('select').first.select_option('YD-BC')
                expect(page.locator('h1')).to_have_text('北辰州')
                page.get_by_text('民生与经济', exact=True).click()
                expect(page.locator('.financial')).to_have_count(12)
                expect(page.locator('.hist')).to_have_count(1)
                check_width(page)
                assert before == len(requests)
            assert all(urlsplit(url).netloc == 'bureau.invalid' for url in requests)
            assert not errors, errors
            print('PASS statistics UI, mobile to desktop, same-origin reads', len(requests))
            context.close()
            browser.close()
    finally:
        child.stdin.close()
        child.wait(timeout=20)


if __name__ == '__main__':
    run()
