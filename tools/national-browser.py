"""Isolated browser checks or a loopback-only preview of the built dev page."""
import argparse
import json
import csv as csv_format
import io
import os
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('html',type=Path)
parser.add_argument('output',type=Path,nargs='?')
parser.add_argument('--serve',action='store_true',help='Serve just the HTML on localhost until Ctrl+C')
args=parser.parse_args()
path=args.html.resolve()
out=args.output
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
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.end_headers()
        self.wfile.write(html)

def run(p):
    errors=[]
    requests=[]
    p.set_default_timeout(15000)
    p.on('pageerror',lambda e: errors.append(e.stack[:600]))
    def log(msg):
        if msg.type=='error':
            if msg.text.startswith('Error: 补建记录与当前城市或日期不符'):
                print('Invalid build date correctly rejected')
            else:errors.append(msg.text[:300])
    p.on('console',log)
    p.on('request',lambda r:requests.append(r.url))
    def text(id):
        return p.inner_text('#'+id)
    def check(name):
        print(name,text('clock'),text('message'),flush=True)
        assert not text('message') and not errors, (errors,text('message'))
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),name
        if out: p.screenshot(path=str(out/(name+'.png')),full_page=True)
    def day(n):
        expect(p.locator('#clock')).to_have_text('第 '+str(n)+' 天',timeout=15000)
        expect(p.locator('#next')).to_be_enabled(timeout=15000)
    def tab(name):
        p.click('[data-tab="'+name+'"]')
    def inspect():
        assert p.locator('#inspection').count()==1
        assert p.locator('#inspection').get_attribute('open') is None
        assert not p.locator('#streetForm,#source,#layout,#ruralList,#planForm').count()
        assert 'road-' not in text('content')
        p.locator('#inspection > summary').click()
        p.wait_for_selector('#layout svg')
    def set_input(name,value):
        p.locator('#'+name).fill(str(value))
    p.goto(url)
    p.context.set_offline(True)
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
    assert '8,154,066' in text('content') and '1,097,739' in text('content')
    assert p.is_disabled('#completeBuild')
    p.click('.reference > summary')
    assert '14,276,187' in text('content') and '5,103,309' in text('content')
    p.click('.reference > summary')
    check('homes')
    p.select_option('#city','0')
    p.wait_for_selector('#neighborhood')
    assert '检查通过' in text('roadResult')
    assert not p.locator('#newLayout svg').count()
    check('streets')
    p.click('#unitDetails summary')
    p.wait_for_selector('#newLayout svg')
    for face,direction in zip('EWNS','东西北南'):
        p.select_option('#face',face)
        assert '朝'+direction in text('roadResult')
        assert p.locator('#newLayout svg').count()==1 and '参考售价' in text('newLayout')
    p.select_option('#newFloor',index=p.locator('#newFloor option').count()-1)
    p.click('#nextBlock')
    set_input('projectIndex',82816)
    p.locator('#projectIndex').press('Tab')
    assert p.is_disabled('#nextBlock') and '检查通过' in text('roadResult')
    check('new-floor')
    p.click('#unitDetails summary')
    p.locator('#newLayout svg').wait_for(state='detached')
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
    p.locator('#streets details:has(> #ruralList) > summary').click()
    assert 'road-' in text('ruralList')
    p.click('#forward')
    for i in [62,23]:
        p.select_option('#city',str(i))
        inspect()
    tab('property')
    p.select_option('#city','all')
    assert '1,719,618' in text('content')
    assert '高收入片区' in text('content')
    with p.expect_download() as d:p.click('#exportProperty')
    quotes=d.value.path().read_bytes()
    data=list(csv_format.reader(io.StringIO(quotes.decode('utf-8-sig'))))
    assert len(data)==1+592*4*3 and all(len(r)==20 for r in data)
    assert sum(int(r[14]) for r in data[1:])==1719618
    assert sum(int(r[15]) for r in data[1:])==1084654
    assert sum(int(r[19]) for r in data[1:])==226068233
    assert all(int(r[14])==int(r[15])+int(r[18]) for r in data[1:])
    assert all(int(r[15])==int(r[16])+int(r[17]) for r in data[1:])
    if out:(out/'property-day1.csv').write_bytes(quotes)
    with p.expect_download() as d:p.click('#export')
    if out:(out/'cities-day1.csv').write_bytes(d.value.path().read_bytes())
    old=text('quotation')
    p.select_option('#grade','premium')
    assert old!=text('quotation')
    p.select_option('#rooms','4')
    set_input('earnings',0)
    assert '超出预算' in text('quotation')
    set_input('earnings',100000)
    assert '预算内' in text('quotation')
    set_input('storey',6)
    assert '有效月收入和楼层' in text('quotation')
    set_input('storey',3)
    tab('market')
    tab('property')
    assert p.input_value('#grade')=='premium' and p.input_value('#rooms')=='4'
    assert p.input_value('#earnings')=='100000' and '预算内' in text('quotation')
    check('property')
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
    invalid=json.loads(saved)
    invalid['builtOn'][0]=11
    p.set_input_files('#file',{'name':'bad.json','mimeType':'application/json','buffer':json.dumps(invalid).encode()})
    expect(p.locator('#message')).to_contain_text('补建记录')
    day(1)
    p.set_input_files('#file',{'name':'save.json','mimeType':'application/json','buffer':saved})
    day(10)
    assert before==text('content')
    p.click('[data-days="30"]')
    day(40)
    tab('property')
    assert '第 2 月' in text('content')
    p.click('#reset')
    p.click('#empty')
    day(1)
    assert p.is_enabled('#completeBuild') and '8,154,066' in text('content')
    p.select_option('#city','0')
    assert '989,096' in text('completeBuild') and not p.locator('#neighborhood').count()
    p.click('#completeBuild')
    p.wait_for_selector('#neighborhood')
    assert p.is_disabled('#completeBuild') and '989,096' in text('batchReport')
    p.select_option('#city','all')
    assert '7,164,970' in text('completeBuild')
    p.click('#next')
    day(2)
    p.click('#completeBuild')
    assert p.is_disabled('#completeBuild') and '7,164,970' in text('batchReport')
    p.click('[data-days="30"]')
    day(32)
    tab('market')
    replay=text('content')
    with p.expect_download() as d:p.click('#save')
    saved=d.value.path().read_bytes()
    assert json.loads(saved)['builtOn']==[1]+[2]*62
    assert b'road-' not in saved
    p.click('#reset')
    p.click('#restart')
    day(1)
    p.set_input_files('#file',{'name':'save.json','mimeType':'application/json','buffer':saved})
    day(32)
    assert text('content')==replay
    for width in [390,320]:
        p.set_viewport_size({'width':width,'height':820})
        for name in ['overview','market','property','services','homes']:
            tab(name)
            check(name+'-'+str(width))
        p.select_option('#city','0')
        p.wait_for_selector('#neighborhood')
        check('new-homes-'+str(width))
        inspect()
        check('map-home-'+str(width))
        p.select_option('#city','all')
    assert requests==[url],requests
    assert not text('message') and not errors
    print('browser checks passed',flush=True)

with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
    url='http://127.0.0.1:'+str(server.server_port)+'/national-life-dev-25m.html'
    print('pid',os.getpid(),url,flush=True)
    if args.serve:
        print('请在本机浏览器打开上方地址。按 Ctrl+C 关闭。',flush=True)
        try:server.serve_forever()
        except KeyboardInterrupt:pass
        raise SystemExit(0)
    from playwright.sync_api import sync_playwright, expect
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as a:
            browser=a.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'))
            try:run(browser.new_page(viewport={'width':1320,'height':900}))
            finally:browser.close()
    finally:server.shutdown()
