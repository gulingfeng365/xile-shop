"""Native Chromium isolated fixture using actual packed R492 + candidate online and cabinet code.
Server HTTP receipt validation separately exercised by exact SQLite test.
"""
import os,json,re,base64,gzip,tempfile,subprocess,threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
original=Path(os.environ['XILE_R492_MAIN'])
def assets(s):return {k:gzip.decompress(base64.b64decode(v)) for k,v in re.findall(r'"(/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"',s)}
def handler(s):
 a=s.index("  if(floor===1&&society.live()&&development[lot.plotId]?.phase==='open'){")
 return s[a:s.index("  if(lot.sector===1&&society.live())",a)]
with tempfile.TemporaryDirectory(prefix='ownpos-browser-') as td:
 out=Path(td)/'candidate.mjs'
 subprocess.run(['node',str(root/'world63-presence-confirm-r492-patch.mjs'),str(original),str(out)],check=True)
 variants={'old':assets(original.read_text()),'new':assets(out.read_text())}; variants['mixed']={**variants['new'],'/city2d-online.js':variants['old']['/city2d-online.js']}; mode='old'
 class H(BaseHTTPRequestHandler):
  def log_message(self,*args):pass
  def do_GET(self):
   global mode
   u=urlparse(self.path)
   if u.path=='/':
    mode=parse_qs(u.query).get('mode',['new'])[0]
    snippet=handler(variants[mode]['/city2d.js'].decode())
    code="""<!doctype html><html data-nation="63"><meta charset="utf-8"><dialog id="note"><h2 id="title">服务台</h2><p id="body">服务台</p><div id="rides"></div></dialog>
    <script type="module">
    import {shopCounter} from '/city2d-enterprise.js';
    import {neighborhood} from '/city2d-online.js';
    const $=id=>document.getElementById(id),modal=$('note'),lot={plotId:'road-fixture',sector:6},here=()=>lot.plotId,floor=1,development={'road-fixture':{phase:'open',kind:1}};
    const identity={cid:'qa-fixture-cid',generation:2};window.identity=identity;
    let snapshot={me:{...identity,history:['fixture']},now:0,account:{deposit:0},enterprises:{'road-fixture':{mine:true,open:true,number:'fixture',cash:120,stock:0,sales:0,price:18,journal:[]}}};
    let pt={room:'road-fixture:1',x:420,y:250,vehicle:false},scope='fixture-scope';
    window.move=()=>{pt={...pt,x:421}};
    window.stats={writes:[]};const society={live:()=>true,tradeSnapshot:()=>snapshot,compete:async command=>{if(command)stats.writes.push(command);return snapshot}};
    const online=neighborhood(()=>({...pt}),()=>true,()=>{},()=>{},undefined,()=>scope);window.onlineTest=online;
    const button=(label,action)=>{let b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;return b};
    const add=(label,fn)=>$('rides').append(button(label,fn));
    """+snippet+"""modal.showModal();window.ready=true;
    </script></html>"""
    payload=code.encode();ct='text/html; charset=utf-8'
   elif u.path in variants[mode]:payload=variants[mode][u.path];ct='text/javascript; charset=utf-8'
   else:self.send_error(404);return
   self.send_response(200);self.send_header('Content-Type',ct);self.send_header('Content-Length',str(len(payload)));self.end_headers();self.wfile.write(payload)
 server=ThreadingHTTPServer(('127.0.0.1',0),H);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();origin=f'http://127.0.0.1:{server.server_port}'
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(executable_path=os.environ.get('XILE_CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--single-process'])
   ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
   held=[];good={'source':'world63-own-presence-receipt-v1','cid':'qa-fixture-cid','generation':2,'room':'road-fixture:1','x':420,'y':250,'vehicle':False,'ageMs':10,'scope':'fixture-scope'}
   response=dict(good);calls={'GET':0,'POST':0}
   def route(r):
    if '/api/world/world63/society/presence' in r.request.url:
     method=r.request.method;calls[method]+=1
     if method=='GET':r.fulfill(status=200,json=response)
     else:held.append(r)
     # Intentionally leave the POST pending: represents a successful
     # server position write but stalled broad response transport.
     return
    if r.request.url.startswith(origin+'/'):r.continue_()
    else:r.abort()
   ctx.route('**/*',route);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   def load(which):
    page.goto(origin+'/?mode='+which);page.wait_for_function('window.ready===true')
   def order():
    page.get_by_role('button',name='营业执照与柜台',exact=True).click()
    page.get_by_role('button',name='进货 6 份 · 含运费 48 元',exact=True).click()
   load('old');order();page.wait_for_timeout(350);assert page.evaluate('stats.writes.length')==0 and calls['GET']==0
   load('new');order();page.wait_for_function('stats.writes.length===1',timeout=1800)
   assert page.evaluate('stats.writes[0].op')=='order';assert calls['GET']>=1
   # Independent actual packed confirm function rejects every mismatch.
   for k,v in [('cid','other'),('generation',1),('room','other:1'),('x',421),('y',251),('vehicle',True),('ageMs',5001),('scope','old-scope'),('source','cache')]:
    response.clear();response.update(good);response[k]=v
    assert page.evaluate('onlineTest.confirmCurrentPosition(identity)') is False,(k,v)
   response.clear();response.update(good)
   assert page.evaluate('onlineTest.confirmCurrentPosition(identity)') is True
   page.evaluate('move()');assert page.evaluate('onlineTest.confirmCurrentPosition(identity)') is False
   # New map bootstrap with an old cached online module must fall back to the original actual heartbeat, not throw.
   load('mixed');getBefore=calls['GET'];postBefore=calls['POST'];order();page.wait_for_timeout(200)
   assert page.evaluate('typeof onlineTest.confirmCurrentPosition')=='undefined'
   assert calls['GET']==getBefore and calls['POST']>=postBefore+1
   assert page.evaluate('stats.writes.length')==0
   held[-1].fulfill(status=200,json={'nearby':[],'alias':'fixture-authoritative-heartbeat'})
   page.wait_for_function('stats.writes.length===1',timeout=2000)
   assert page.evaluate('stats.writes[0].op')=='order'
   assert not errors,errors
   for r in held:
    try:r.abort()
    except Exception:pass
   browser.close()
   print(json.dumps({'oldOrderWaitingOnPost':True,'newFreshServerProofImmediatelyOrders':True,'rejectsNineMismatchesAndMovedPlayer':True,'mixedOldOnlineFallsBackToActualHeartbeat':True,'actualPackedClientModules':True,'viewport':'390x844','productionWrites':0,'httpCalls':calls}))
 finally:server.shutdown();server.server_close();thread.join()

