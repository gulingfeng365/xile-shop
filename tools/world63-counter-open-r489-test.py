"""Native Chromium regression of the exact packed map handler and actual shopCounter.
Injected presence/ledger responses, not production traffic. All resources loopback.
"""
import base64, gzip, hashlib, json, os, re, subprocess, tempfile, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
original=Path(os.environ['XILE_R489_MAIN'])
expected=os.environ.get('XILE_COUNTER_EXPECTED_MAIN','c290eed40a2e34158b95970b652410b3e4c51048971667c2366b5cce57864553')
expected_map=os.environ.get('XILE_COUNTER_EXPECTED_MAP','e88ac1f32177ae7d5bbc5b8fc998aa0c226e952750ff63039acfbfa9280b2e63')
def assets(text):
    return {n:gzip.decompress(base64.b64decode(v)) for n,v in re.findall(r'"(/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"',text)}
def handler(text):
    first=text.index("  if(floor===1&&society.live()&&development[lot.plotId]?.phase==='open'){")
    end=text.index("  if(lot.sector===1&&society.live())",first)
    return text[first:end]
with tempfile.TemporaryDirectory(prefix='counter-exact-') as td:
    out=Path(td)/'candidate.mjs'
    p=subprocess.run(['node',str(root/'world63-counter-open-r489-patch.mjs'),str(original),str(out),expected,expected_map],check=True,text=True,capture_output=True)
    report=json.loads(p.stdout)
    prior,fix=assets(original.read_text()),assets(out.read_text())
    assert prior.keys()==fix.keys()
    assert [key for key in prior if prior[key]!=fix[key]]==['/city2d.js']
    src={'old':handler(prior['/city2d.js'].decode()),'new':handler(fix['/city2d.js'].decode())}
    print(json.dumps(report),flush=True)
    class H(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_GET(self):
            u=urlparse(self.path)
            if u.path=='/':
                mode=parse_qs(u.query).get('mode',['new'])[0]
                code="""<!doctype html><html data-nation="63" lang="zh-CN"><head><meta charset="utf-8"></head><body>
                <dialog id="note"><h2 id="title">甲区展示台</h2><p id="body">展示台</p><div id="rides"></div><button id="close">返回</button></dialog>
                <script type="module">
                import {shopCounter} from '/city2d-enterprise.js';
                const $=id=>document.getElementById(id),modal=$('note');
                const lot={plotId:'fixture-shop',sector:6},here=()=>lot.plotId,floor=1,development={'fixture-shop':{phase:'open',kind:1}};
                window.stats={presence:0,reads:0,writes:[]};let snap={me:{history:['操作成功']},now:0,account:{deposit:0},enterprises:{'fixture-shop':{number:'fixture-license',mine:true,open:true,cash:120,stock:0,sales:0,price:18,journal:[],pnl:{revenue:0,wages:0,costs:0,netProfit:0}}}};
                window.setMissing=()=>{snap=null};
                let settle=null;window.settlePosition=value=>settle?.(value);
                const society={live:()=>!!snap,tradeSnapshot:()=>snap,compete:async command=>{
                 if(!command){stats.reads++;return snap}
                 stats.writes.push(command);return {...snap,me:{history:['本地模拟操作回执']}};
                }};
                const online={refresh(){stats.presence++;return new Promise(resolve=>{settle=resolve})}};
                const button=(label,action)=>{let b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;return b};
                const add=(label,fn)=>$('rides').append(button(label,fn));
                $('close').onclick=()=>modal.close();
                """+src[mode]+"""
                $('rides').append(button('展示台其他功能',()=>{}));
                modal.showModal();window.ready=true;
                window.reopen=()=>{modal.close();$('rides').replaceChildren(button('新面板',()=>{}));modal.showModal()};
                </script></body></html>"""
                payload=code.encode();ct='text/html; charset=utf-8'
            elif u.path in prior:
                payload=prior[u.path];ct='text/javascript; charset=utf-8' if u.path.endswith(('.js','.mjs')) else 'application/octet-stream'
            else:self.send_error(404);return
            self.send_response(200);self.send_header('Content-Type',ct);self.send_header('Content-Length',str(len(payload)));self.end_headers();self.wfile.write(payload)
    server=ThreadingHTTPServer(('127.0.0.1',0),H)
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    origin=f'http://127.0.0.1:{server.server_port}'
    steps=[]
    try:
        with sync_playwright() as pw:
            for viewport in [{'width':1280,'height':820},{'width':390,'height':844}]:
                b=pw.chromium.launch(executable_path=os.environ.get('XILE_CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--single-process'])
                c=b.new_context(viewport=viewport,is_mobile=viewport['width']<500,has_touch=viewport['width']<500)
                c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
                page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
                click=lambda label:page.get_by_role('button',name=label,exact=True).click()
                def load(mode):
                    page.goto(origin+'/?mode='+mode);page.wait_for_function('window.ready===true')
                def value():return page.evaluate('window.stats')
                def order():
                    page.get_by_role('button',name='进货 6 份 · 含运费 48 元',exact=True).click()
                load('old');click('营业执照与柜台');page.wait_for_timeout(250)
                assert page.locator('#body').inner_text()=='展示台'
                assert value()=={'presence':1,'reads':0,'writes':[]}
                assert page.get_by_role('button',name='进货 6 份 · 含运费 48 元').count()==0
                load('new');click('营业执照与柜台')
                assert '最近一次同步' in page.locator('#body').inner_text()
                assert value()=={'presence':0,'reads':0,'writes':[]}
                assert page.get_by_role('button',name='进货 6 份 · 含运费 48 元').is_visible()
                click('刷新账目')
                page.wait_for_function("document.querySelector('#body').textContent.includes('已刷新')")
                assert value()=={'presence':0,'reads':1,'writes':[]}
                order();page.wait_for_function('stats.presence===1')
                assert value()['writes']==[]
                page.evaluate('settlePosition(false)');page.wait_for_function("document.querySelector('#body').textContent.includes('未提交操作')")
                assert value()['writes']==[]
                order();page.wait_for_function('stats.presence===2')
                page.evaluate('settlePosition(true)');page.wait_for_function('stats.writes.length===1')
                cmd=value()['writes'][0];assert {k:cmd[k] for k in ('type','id','op')}=={'type':'enterprise','id':'fixture-shop','op':'order'} and cmd.get('price') is None,cmd
                load('new');click('营业执照与柜台');order();page.wait_for_function('stats.presence===1')
                page.evaluate('reopen();settlePosition(true)');page.wait_for_timeout(150)
                assert value()['writes']==[]
                load('new');page.evaluate('setMissing()');click('营业执照与柜台')
                assert '尚未同步' in page.locator('#body').inner_text()
                assert value()=={'presence':0,'reads':0,'writes':[]}
                assert page.get_by_role('button',name='进货 6 份 · 含运费 48 元').count()==0
                assert not errors,errors
                steps.append({'viewport':viewport,'oldStalled':True,'newImmediate':True,'readOnlyRefresh':True,'falsePositionNoMutation':True,'successPositionOriginalMutation':True,'staleDialogNoMutation':True,'missingSnapshotNoMutation':True,'realChromiumFixture':True})
                b.close()
    finally:server.shutdown();server.server_close();thread.join()
    print(json.dumps({'ok':True,'cases':steps,'productionWrites':0}),flush=True)

