from playwright.sync_api import sync_playwright
import sys,os
out=sys.argv[1];os.makedirs(out,exist_ok=True)
items={'noodles':'夜读热汤面','tea':'绿意补给茶','soda':'柑橘气泡饮','unsweetened-oolong':'无糖乌龙茶'}
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader'])
 for mob in [False,True]:
  p=b.new_page(viewport=dict(width=390 if mob else 960,height=760 if mob else 640),is_mobile=mob,has_touch=mob)
  p.on('pageerror',lambda e:print(e))
  p.on('console',lambda m:print(m.text[:180]) if m.type in ['error','warning'] else None)
  p.route('**/api/**',lambda r:r.fulfill(json=dict(user=dict(id='test'),inventory=[dict(id=k,name=v,quantity=2) for k,v in items.items()])))
  p.goto('http://127.0.0.1:8111/explore?peopleAt=1.17')
  assert not p.evaluate("performance.getEntriesByType('resource').some(x=>x.name.includes('.glb'))")
  p.locator('#enter').click();p.wait_for_function('!!document.fullscreenElement')
  p.wait_for_selector('#inspect-walker',timeout=50000)
  for k,v in items.items():
   p.locator('#exp-bag-open').click();p.locator('[aria-label="拿出'+v+'"]').click()
   if out!='old':p.wait_for_selector('#exp-carry-view image[data-grip="'+k+'"]',timeout=22000)
   p.wait_for_timeout(300);p.screenshot(path=out+'/'+('m' if mob else 'd')+k+'.png')
   p.locator('#exp-put-away').click();assert p.locator('#exp-carry-view').is_hidden();print(mob,k)
  p.locator('#exit').click();p.close()
