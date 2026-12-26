from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import json
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(Path('.').resolve())))
Thread(target=server.serve_forever,daemon=True).start()
results=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=__import__('os').getenv('CHROMIUM_EXECUTABLE') or None,headless=True)
  for label,w,h in [('desktop',1280,800),('mobile',390,844)]:
   page=b.new_page(viewport={'width':w,'height':h},is_mobile=(label=='mobile'),has_touch=(label=='mobile'))
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/development/society/world63-pop-district-infill.browser.html')
   page.wait_for_function('window.__proof?.index===0',timeout=45000)
   for index in [0,47,116,232]:
    if index: page.locator('#select').select_option(str(index));page.wait_for_function(f'window.__proof?.index==={index}')
    q=page.evaluate('window.__proof');assert q['tiles']==9 and q['buildings']==18 and q['doors']==18 and q['uniqueColors']>200 and q['scroll']<=q['width'],q
    results.append({'viewport':label,**q})
   assert not errors,errors
   page.screenshot(path=f'/tmp/r530-infill-{label}.png');page.close()
  b.close()
finally: server.shutdown()
print(json.dumps({'browser':'real Chromium, existing blockArt + actual candidate map.at', 'samples':results,'errors':[]},ensure_ascii=False))
