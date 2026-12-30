"""Archived R1078 public-module/real-signed-address Chromium test. No production login or navigation.
  python selected-door-cue-current.test.py --modules <public original asset directory> --map <signed map dir> --chromium <browser>"""
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
import threading,json,argparse,hashlib
P=argparse.ArgumentParser()
for k in ['modules','map','chromium']:P.add_argument('--'+k,type=Path,required=True)
a=P.parse_args()
ROOT=Path(__file__).resolve().parent
meta=json.loads((ROOT/'selected-door-cue-current.json').read_text())
sha=lambda b:hashlib.sha256(b).hexdigest()
modules={p:(a.modules/p[1:]).read_bytes() for p in meta['modules']}
assert all(sha(b)==meta['modules'][p] for p,b in modules.items()),'wrong public module'
manifest=(a.map/'manifest.json').read_bytes();assert sha(manifest)==meta['manifestDigest']
ref=next(x for x in json.loads(manifest)['districts'] if x['id']=='YD-XL-XLC-YX')
raw=(a.map/'districts/YD-XL-XLC-YX.json').read_bytes();assert sha(raw)==ref['digest'] and len(raw)==ref['bytes']
modules['/district.json']=raw;modules['/test.mjs']=(ROOT/'selected-door-cue-current.browser.mjs').read_bytes()
class H(BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  p=urlsplit(self.path).path
  if p=='/':b=b'<!DOCTYPE html><html data-nation="63"><script type="module" src="/test.mjs"></script></html>';typ='text/html'
  elif p in modules:b=modules[p];typ='application/json' if p.endswith('.json') else 'text/javascript'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
class S(ThreadingHTTPServer):request_queue_size=128
s=S(('127.0.0.1',0),H);t=threading.Thread(target=s.serve_forever,daemon=True);t.start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=str(a.chromium),args=['--no-sandbox','--disable-dev-shm-usage'])
  pg=b.new_page(viewport={'width':720,'height':640})
  errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
  pg.goto('http://127.0.0.1:'+str(s.server_port));pg.wait_for_function('window.run!==undefined',timeout=50000)
  result=pg.evaluate('run()');assert not errors,errors
  print(json.dumps({'browser':b.version,'result':result},ensure_ascii=False),flush=True);b.close()
finally:s.shutdown();s.server_close();t.join()
