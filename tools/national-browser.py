"""Isolated browser checks for a built national-life-dev-25m.html, no live service."""
import json
import os
import sys
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

path=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]) if len(sys.argv)>2 else None
if out: out.mkdir(parents=True,exist_ok=True)
html=path.read_bytes()
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path!='/national-life-dev-25m.html':
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type','text/html; charset=utf-8')
        self.send_header('Content-Length',str(len(html)))
        self.end_headers()
        self.wfile.write(html)

def run(p):
    errors=[]
    requests=[]
    p.set_default_timeout(15000)
    p.on('pageerror',lambda e: errors.append(e.stack[:600]))
    p.on('console',lambda m: print(m.type,m.text[:300]) if m.type=='error' else None)
    p.on('request',lambda r:requests.append(r.url))
    def text(id):
        return p.inner_text('#'+id)
    def check(name):
        print(name,text('clock'),text('message'),flush=True)
        assert not text('message') and not errors, (errors,text('message'))
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),name
        if out: p.screenshot(path=str(out/(name+'.png')),full_page=True)
    def day(n):
        p.wait_for_function("day=>document.querySelector('#clock').innerText==='第 '+day+' 天' && !document.querySelector('#next').disabled",arg=n)
    def tab(name):
        p.click('[data-tab="'+name+'"]')
    def inspect():
        assert p.locator('#inspection').count()==1
        assert not p.locator('#inspection').get_attribute('open')
        assert not p.locator('#streetForm,#source,#layout,#ruralList,#planForm').count()
        assert 'road-' not in text('content')
        p.locator('#inspection > summary').click()
        p.wait_for_selector('#layout svg')
    def set_input(name,value):
        p.locator('#'+name).fill(str(value))
    p.goto(url)
    try: day(1)
    except Exception:
        print(errors,text('message'))
        raise
    check('overview')
    assert '开发页' in p.title() and '开发专用' in p.inner_text('.scope')
    assert "connect-src 'none'" in p.get_attribute('meta[http-equiv="Content-Security-Policy"]','content')
    assert not p.locator('script[src],link[href^="http"],a[href],iframe').count()
    assert '试玩' not in p.inner_text('body')
    assert '25,000,000' in text('content') and '13,227,834' in text('content')
    assert p.locator('#city option').count()==64 and p.locator('path.region').count()==63
    p.select_option('#metric','2')
    p.locator('#map [data-city="0"]').press('Enter')
    assert p.input_value('#city')=='0' and '3,000,000' in text('content')
    p.select_option('#city','all')
    tab('homes')
    assert '14,276,187' in text('content') and '5,103,309' in text('content')
    check('homes')
    p.select_option('#city','0')
    inspect()
    check('map-home')
    first=text('source')
    p.click('#nextHome')
    p.wait_for_selector('#layout svg')
    assert first!=text('source')
    p.fill('#address',first.split()[0])
    p.click('#streetForm .primary')
    assert first==text('source')
    p.fill('#address','road-0#999')
    p.click('#streetForm .primary')
    assert text('addressError') and not text('source') and not p.locator('#layout svg').count()
    p.click('#nextHome')
    p.wait_for_selector('#layout svg')
    p.click('#infill')
    assert '拟增建' in text('design')
    p.locator('#streets summary').click()
    assert 'road-' in text('ruralList')
    p.click('#forward')
    for i in [62,23]:
        p.select_option('#city',str(i))
        inspect()
    tab('market')
    p.select_option('#city','all')
    check('market')
    p.click('.settings summary')
    set_input('capacityPct',0)
    set_input('clinicPct',0)
    p.click('#next')
    day(2)
    p.click('#next')
    day(3)
    assert p.locator('.cards .kpi').nth(2).locator('strong').inner_text()=='0'
    tab('services')
    assert p.locator('.cards .kpi').nth(3).locator('strong').inner_text()=='0'
    p.click('#defaults')
    p.click('[data-days="7"]')
    day(10)
    p.click('.settings summary')
    check('services')
    p.click('[data-network="planned"]')
    assert '区级规划' in text('content')
    p.select_option('#city','62')
    day(10)
    p.click('[data-network="mapped"]')
    p.select_option('#city','all')
    before=text('content')
    with p.expect_download() as d:p.click('#save')
    saved=d.value.path().read_bytes()
    assert sum(row['days'] for row in json.loads(saved)['changes'])==10
    with p.expect_download() as d:p.click('#export')
    csv=d.value.path().read_text('utf-8-sig')
    assert len(csv.splitlines())==64 and 'road-' not in csv and 'design/' not in csv
    p.click('#reset')
    p.click('#restart')
    day(1)
    p.set_input_files('#file',{'name':'save.json','mimeType':'application/json','buffer':saved})
    day(10)
    assert before==text('content')
    p.click('[data-days="30"]')
    day(40)
    for width in [390,320]:
        p.set_viewport_size({'width':width,'height':820})
        for name in ['overview','market','services','homes']:
            tab(name)
            check(name+'-'+str(width))
        p.select_option('#city','0')
        inspect()
        check('map-home-'+str(width))
        p.select_option('#city','all')
    assert requests==[url],requests
    print('browser checks passed',flush=True)

with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
    url='http://127.0.0.1:'+str(server.server_port)+'/national-life-dev-25m.html'
    print('pid',os.getpid(),url,flush=True)
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as a:
            browser=a.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'))
            try:run(browser.new_page(viewport={'width':1320,'height':900}))
            finally:browser.close()
    finally:server.shutdown()
