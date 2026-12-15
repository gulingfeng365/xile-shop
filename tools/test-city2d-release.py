"""Exercise the real integrated Worker output, with no public service calls."""
import os
from playwright.sync_api import sync_playwright
url=os.environ['CITY_URL']
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':1200,'height':860})
 p.set_default_timeout(30000)
 errors=[];modules=set()
 def verify(r):
  if not r.url.startswith(url+'/city2d'):return
  if r.headers.get('x-city2d-version')!='transit-r72':errors.append(r.url)
  if '.js?' in r.url or '.mjs?' in r.url:
   assert r.url.endswith('?v=r72')
   modules.add(r.url)
  if r.url.endswith('/city2d'):
   assert 'no-store' in r.headers['cache-control']
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('response',verify)
 p.route('**/*',lambda route:route.continue_() if route.request.url.startswith(url+'/') else route.abort())
 assert p.request.get(url+'/city2d').headers['x-fixture-origin']=='existing'
 p.goto(url+'/life')
 p.click('[href="/city2d"]')
 p.wait_for_selector('#game[data-near=home]')
 p.wait_for_selector('#society output:has-text("原耽银行")',state='attached')
 assert len(modules)>30 and not errors,(len(modules),errors)
 for n in range(16):
  p.click('#turnRight');p.wait_for_selector(f'#game[data-yaw="{(n+1)%16}"]')
 p.wait_for_selector('#stick')
 def read():return p.evaluate("fetch('/api/world/society').then(r=>r.json())")
 before=read()
 assert before['account']['deposit']==2000 and not before['preview']
 status=p.evaluate("""async()=>{const r=await fetch('/api/world/society',{method:'POST',headers:{'Content-Type':'application/json'},
 body:JSON.stringify({type:'shop',firm:6,price:18,request:'fixture-buy'})});return r.status}""")
 assert status==200,status
 after=read()
 assert after['account']['deposit']==1982
 assert after['me']['bag']['6']==1
 assert not errors,errors
 print('Integrated build,',len(modules),'modules, private walking map, 16 camera steps, simulated bank debit and inventory checked')
 b.close()
