from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
import sys,os,time,json
root=Path(__file__).resolve().parents[1]
site=root/os.environ.get('SITE','site')
def launch(browser):
 p=browser.new_page(viewport={'width':412,'height':915},is_mobile=True,has_touch=True,device_scale_factor=2)
 p.set_default_timeout(4000)
 errors=[];p.errors=errors
 p.on('pageerror',lambda e:errors.append(str(e)) or print('ERROR',e,e.stack[:300]))
 def intercept(route):
  url=urlsplit(route.request.url)
  assert url.hostname=='trial.invalid'
  n=Path(url.path).name
  if n=='delayed':
   time.sleep(int(url.query.split('=')[1])/1000)
   return route.fulfill(status=200,json={})
  f=site/n
  if n=='compare-orbit.js':return route.fulfill(body=(site/'city2d-orbit.js').read_text().replace('screen=viewportScreen(cam,w,h,0);','screen=viewportScreen(cam,w,h);'),content_type='text/javascript;charset=utf-8')
  if not f.is_file() or f.suffix not in ('.js','.mjs','.html','.css'):return route.fulfill(status=503,json={})
  s=f.read_text()
  if n=='city2d-transit.js' and sys.argv[-1].endswith('extras341.py'):
   s=s.replace(' return open\n',""" open.fixtureLeg=mode=>{
    const line=lines.find(l=>l.mode===mode),[from,to]=line.path;
    trip=[{line,from,to}];lab.start=clock();lab.phase=clock;ride({resumed:true});
    return [from,to,line.name]
   };
   return open
""")
  if n=='city2d.js':s+='\n'+(root/'tools/mobile340.js').read_text()+'\n'+(root/'tools/reentry341.js').read_text()
  route.fulfill(body=s,content_type={'.html':'text/html','.css':'text/css'}.get(f.suffix,'text/javascript')+';charset=utf-8')
 p.route('**/*',intercept)
 p.goto('https://trial.invalid/open-world.html')
 p.wait_for_function("window.lab && lab.active()")
 return p
if __name__=='__main__':
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  p=launch(browser)
  print(p.evaluate('lab.info()'))
  if len(sys.argv)>1:exec(Path(sys.argv[1]).read_text())
  assert not p.errors,p.errors
  browser.close()
