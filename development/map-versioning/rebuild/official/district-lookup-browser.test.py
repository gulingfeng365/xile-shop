from pathlib import Path
import argparse,hashlib,json,threading
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
P=argparse.ArgumentParser()
for e in ['modules','map','chromium']:P.add_argument('--'+e,type=Path,required=True)
P.add_argument('--rate',type=int,nargs='+',default=[1,4])
a=P.parse_args()
root=Path(__file__).resolve().parent
meta=json.loads((root/'district-lookup-r1073.json').read_text())
sha=lambda b:hashlib.sha256(b).hexdigest()
modules={name:(a.modules/name).read_bytes() for name in meta['retained']}
assert all(sha(v)==meta['retained'][name] for name,v in modules.items()),"stale module fixture"
raw=(root/'../../../../site/city2d-district-infill-geography.js').read_text().replace("from './city2d-district-infill-polygons.js'","from './city2d-district-infill-polygons.js?v=districtInfill692-8e069f14'").encode()
assert sha(raw)==meta['candidateSha256']
modules['candidate-geography.js']=raw
modules['geometry-bench.mjs']=(root/'district-lookup-browser-bench.mjs').read_bytes()
manifest=(a.map/'manifest.json').read_bytes()
assert sha(manifest)==meta['manifest'],'different signed fixture'
refs={x['id']:x for x in json.loads(manifest)['districts']}
ids=['YD-XL-XLC-'+x for x in ['YX','D05','SQ','DH','NW','D06']]+['YD-XL-03-D01']
for id in ids:
 raw=(a.map/'districts'/(id+'.json')).read_bytes()
 assert sha(raw)==refs[id]['digest'] and len(raw)==refs[id]['bytes'],'damaged district'
 modules[id+'.json']=raw
html=b'<!DOCTYPE html><html data-nation="63"><script type="module">import {check} from "/geometry-bench.mjs";window.run=async()=>check(await Promise.all(IDS.map(async id=>await(await fetch(id+".json")).json())));</script></html>'.replace(b'IDS',json.dumps(ids).encode())
class H(BaseHTTPRequestHandler):
 def log_message(self,*x): pass
 def do_GET(self):
  n=urlsplit(self.path).path[1:]
  if not n:b=html;kind='text/html'
  elif n in modules:b=modules[n];kind='application/json' if n.endswith('.json') else 'text/javascript'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Length',str(len(b)));self.send_header('Content-Type',kind);self.end_headers();self.wfile.write(b)
class S(ThreadingHTTPServer): request_queue_size=128
s=S(('127.0.0.1',0),H);t=threading.Thread(target=s.serve_forever,daemon=True);t.start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=str(a.chromium),args=['--no-sandbox','--disable-dev-shm-usage'])
  for rate in a.rate:
   c=b.new_context();pg=c.new_page()
   d=c.new_cdp_session(pg);d.send('Emulation.setCPUThrottlingRate',{'rate':rate})
   pg.goto('http://127.0.0.1:'+str(s.server_port));pg.wait_for_function('window.run!==undefined')
   print(json.dumps({'browser':b.version,'rate':rate,'result':pg.evaluate('run()')}),flush=True);c.close()
  b.close()
finally:s.shutdown();s.server_close();t.join()
