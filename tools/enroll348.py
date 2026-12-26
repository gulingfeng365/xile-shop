# CITY_NATIONAL=1 node tools/city2d-birth-layouts.mjs > /tmp/layouts342
# python tools/enroll348.py /tmp/layouts342
import os,json,sys,subprocess
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
site=root/os.getenv('SITE','site')
url='https://trial.invalid/open-world/birth-trial'
with subprocess.Popen(['node',str(root/'tools/enroll348.mjs'),sys.argv[1]],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as db, sync_playwright() as pw:
 def send(i,url,body,scope=""):
  db.stdin.write(json.dumps([i,url,body,scope])+'\n')
  db.stdin.flush()
  return json.loads(db.stdout.readline())
 def intercept(i,r):
  u=urlsplit(r.request.url)
  assert u.hostname=='trial.invalid'
  if u.path=='/open-world/birth-trial':
   status,mime,body=send(i,r.request.url,r.request.post_data,r.request.headers.get("x-birth-scope",""))
   return r.fulfill(status=status,content_type=mime,body=body)
  f=site/Path(u.path).name
  if not f.exists() or f.suffix not in ('.js','.mjs'):print('missing',f);return r.abort()
  r.fulfill(content_type='text/javascript;charset=utf-8',body=f.read_bytes())
 browser=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox'])
 errors=[]
 def session(i):
  page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  page.set_default_timeout(12000)
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('**/*',lambda route:intercept(i,route))
  page.goto(url)
  return page
 def choose(p):
  for j in range(3):p.locator('select').nth(j).select_option('0')
 def issue(p):
  p.get_by_text('申请同胎配对码').click()
  return p.get_by_label('我的配对码').input_value()
 def agree(p,code):
  choose(p)
  p.locator('textarea').fill(code)
  p.get_by_text('确认同胎成员和出生地').click()
 def verify(p,n):
  p.reload()
  p.locator('summary').click()
  p.locator('[aria-label="'+str(n)+'室，本人出生住宅"]').wait_for()
  assert '消耗 3 点，剩余 0 点' in p.get_by_role('status').inner_text()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 a,b,c,d=[session(i) for i in range(4)]
 x=issue(a);y=issue(b)
 a.get_by_label('体魄').fill('8')
 a.get_by_label('敏捷').fill('4')
 agree(a,y)
 a.get_by_text('已提交 2 人',exact=False).wait_for()
 a.get_by_text('撤回并退出同胎登记').click()
 a.get_by_text('申请同胎配对码').wait_for()
 agree(b,x)
 b.get_by_text('已提交 2 人',exact=False).wait_for()
 b.get_by_text('撤回并退出同胎登记').click()
 b.get_by_text('申请同胎配对码').wait_for()
 print('cancel preserves availability')
 choose(c);c.get_by_text('确认出生地').click()
 c.locator('summary').wait_for();verify(c,401)
 x=issue(a);y=issue(b)
 a.get_by_label('体魄').fill('8')
 a.get_by_label('敏捷').fill('4')
 agree(a,y);a.get_by_text('已提交 2 人',exact=False).wait_for()
 agree(b,x);b.locator('summary').wait_for()
 for p in [a,b]:
  verify(p,402)
  p.get_by_text('2 人同胎登记',exact=False).wait_for()
 choose(d);d.get_by_text('确认出生地').click()
 d.locator('summary').wait_for();verify(d,403)
 assert json.loads(send(0,url+'?status',None)[2])['stats']['fitness']==8
 assert json.loads(send(1,url+'?status',None)[2])['stats']['fitness']==6
 print('401,402+402,403',errors)
 assert not errors
 browser.close()
