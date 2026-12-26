"""Drive actual exact-host native local candidate via two independent fixture browser sessions."""
import sys,json,os
from playwright.sync_api import sync_playwright, expect
origin,width,height,token,shot=sys.argv[1:]; origin=origin.rstrip('/');width=int(width);height=int(height)
base='/api/world/world63/pop-manufacturing-pilot'
a='local-10633-10690-0';b='local-10631-10691-0'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('XILE_MFG_CHROMIUM') or None,args=['--no-sandbox'])
 ctx=browser.new_context(viewport={'width':width,'height':height},is_mobile=width<500,has_touch=width<500,ignore_https_errors=True)
 page=ctx.new_page();errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
 assert page.goto(origin+base+'/page').status==404
 ctx.add_cookies([{'name':'__Host-xile_session','value':'mfg-native-other-fixture','url':origin,'secure':True,'httpOnly':True,'sameSite':'Lax'}])
 assert page.goto(origin+base+'/page').status==404
 ctx.clear_cookies()
 ctx.add_cookies([{'name':'__Host-xile_session','value':token,'url':origin,'secure':True,'httpOnly':True,'sameSite':'Lax'}])
 resp=page.goto(origin+base+'/page');assert resp.status==200,resp.status
 def wait():
  page.locator('.ledger').wait_for(timeout=20000)
  expect(page.locator("[aria-live]")).not_to_have_text("正在核对服务端…",timeout=30000)
  assert '失败' not in page.locator('[aria-live]').inner_text()
 def click(action,sel):
  btn=page.locator(f'button[data-action="{action}"][data-selection="{sel}"]')
  (btn.tap if width<500 else btn.click)(timeout=20000)
  wait()
  assert '未执行' not in page.locator('[aria-live]').inner_text(),action+' '+page.locator('[aria-live]').inner_text()
 def has(action,sel):return page.locator(f'button[data-action="{action}"][data-selection="{sel}"]').count()>0
 def metric(name):return int(page.locator(f'[data-metric="{name}"]').get_attribute('data-value'))
 wait()
 assert page.locator('h1').inner_text().startswith('松泽市')
 assert metric('factory_cash')==64 and metric('supplier_stock')==2 and metric('buyer_flour')==0
 for uid in [a,b]:click('seek-work',uid)
 walked=[]
 for uid in [a,b]:
  click('start-commute',uid);steps=0
  while has('advance-commute',uid) and steps<130:click('advance-commute',uid);steps+=1
  assert steps>0 and steps<130
  while has('wait-for-shift',uid):click('wait-for-shift',uid)
  click('check-in',uid)
  text=page.locator('[data-worker="'+uid+'"]').inner_text();assert '2 道门' in text and '已签到' in text,text;walked.append([uid,steps,text])
  if uid==a:click('receive',a)
 page.reload();wait();assert metric('raw')==1 and metric('factory_cash')==34
 click('mill',a);assert metric('pending')==2
 click('inspect',b);assert metric('flour')==2 and metric('pending')==0
 with page.expect_request(lambda r:r.method=='POST' and r.url.endswith(base)) as captured:
  click('ship',a)
 exact=captured.value.post_data_json;assert exact['action']=='ship' and exact['selection']==a
 assert metric('buyer_flour')==1 and metric('order_remaining')==0
 # Replay through browser with identical original POST id. Simulate lost response by
 # retaining the exact prior action in session storage, then use exposed retry UI.
 req=page.evaluate("() => sessionStorage.getItem('xile:private-mfg:request:v1')")
 assert req is None
 page.evaluate("p=>sessionStorage.setItem('xile:private-mfg:request:v1',JSON.stringify(p))",exact)
 page.reload();wait();page.locator('[data-action=retry]').click();wait()
 assert '不重复' in page.locator('[aria-live]').inner_text()
 page.reload();wait();assert metric('factory_cash')==62 and metric('cost')==32 and metric('revenue')==30 and metric('flour')==1
 assert page.locator('.ledger').inner_text().find('实发工资 0')>=0
 assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
 assert not errors,errors
 page.screenshot(path=shot,full_page=True)
 print(json.dumps({'viewport':[width,height],'walked':walked,'shipments':1,'cash':62,'cost':32,'revenue':30,'stock':1,'wages':0,'noOverflow':True,'pageErrors':errors},ensure_ascii=False),flush=True)
 browser.close()
