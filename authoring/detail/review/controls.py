from playwright.sync_api import sync_playwright
import sys,os
out=sys.argv[1];os.makedirs(out,exist_ok=True)
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader'])
 for mobile in [False,True]:
  p=b.new_page(viewport=dict(width=390 if mobile else 960,height=760 if mobile else 640),is_mobile=mobile,has_touch=mobile)
  p.on('pageerror',lambda e:print(e));p.on('console',lambda m:print(m.text[:120]) if m.type=='error' else None)
  p.goto('http://127.0.0.1:8111/explore?peopleAt=1.17')
  assert not p.evaluate("performance.getEntriesByType('resource').some(x=>x.name.includes('.glb'))")
  p.locator('#enter').click();p.wait_for_function('!!document.fullscreenElement');p.wait_for_selector('#inspect-walker',timeout=40000);p.wait_for_timeout(1200)
  p.wait_for_function("world.dataset.person==='ready' && world.dataset.parkedCar==='ready' && world.dataset.martAsset==='blender-glb'")
  z=p.evaluate("world.dataset.worldZ")
  if mobile:
   r=p.locator('#exp-stick').bounding_box()
   c=p.context.new_cdp_session(p)
   c.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=r['x']+r['width']/2,y=r['y']+r['height']*.21)]))
  else:p.keyboard.down('w')
  p.wait_for_function("z=>world.dataset.worldZ!==z",arg=z,timeout=18000)
  if mobile:c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
  else:p.keyboard.up('w')
  print(mobile,z,p.evaluate("world.dataset.worldZ"))
  p.locator('#level').click();p.locator('#exit').click();p.wait_for_function('!document.fullscreenElement');p.close();print('ok',mobile)
