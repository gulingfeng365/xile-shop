# CITY_NATIONAL=1 node tools/city2d-birth-layouts.mjs > /tmp/layouts342
# python tools/birth342.py /tmp/layouts342
import os,json,sys,subprocess
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
site=root/os.getenv('SITE','site')
url='https://trial.invalid/open-world/birth-trial'
with subprocess.Popen(['node',str(root/'tools/birth342.mjs'),sys.argv[1]],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as db, sync_playwright() as pw:
 def send(i,url,body):
  db.stdin.write(json.dumps([i,url,body])+'\n')
  db.stdin.flush()
  return json.loads(db.stdout.readline())
 def intercept(i,r):
  u=urlsplit(r.request.url)
  assert u.hostname=='trial.invalid'
  if u.path=='/open-world/birth-trial':
   status,mime,body=send(i,r.request.url,r.request.post_data)
   return r.fulfill(status=status,content_type=mime,body=body)
  f=site/Path(u.path).name
  if not f.exists() or f.suffix not in ('.js','.mjs'):print('missing',f);return r.abort()
  r.fulfill(content_type='text/javascript;charset=utf-8',body=f.read_bytes())
 browser=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox'])
 errors=[]
 for i in [0,1,2,36]:
  if i==36:
   for n in range(3,36):
    status,_,body=send(n,url,'{"state":0,"city":0,"ward":0}')
    assert status==200
    room=json.loads(body)['home']['room']
    assert int(room)==json.load(open(sys.argv[1]))['plans'][0][0][n]
  p=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  p.set_default_timeout(22000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('**/*',lambda route:intercept(i,route))
  p.goto(url)
  for j in range(3):
   p.locator('select').nth(j).select_option('0')
   assert str(2-j)+' 点' in p.get_by_role('status').inner_text()
  p.get_by_role('button',name='确认出生地').click()
  if i==36:
   p.get_by_text('未能分配',exact=False).wait_for()
   assert json.loads(send(i,url+'?status',None)[2])=={'home':None,'fresh':True}
   print('full house denied')
  else:
   for _ in range(2):
    p.locator('summary').click()
    p.locator('[aria-label="'+str(401+i)+'室，本人出生住宅"]').wait_for()
    assert '消耗 3 点，剩余 0 点' in p.get_by_role('status').inner_text()
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    if not _:p.reload()
   print('verified',401+i)
  p.close()
 assert not errors,errors
 browser.close()
