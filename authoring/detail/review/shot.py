from playwright.sync_api import sync_playwright
import sys,os
out=sys.argv[1];os.makedirs(out,exist_ok=True)
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader'])
 for mobile in [False,True]:
  p=b.new_page(viewport=dict(width=390 if mobile else 960,height=760 if mobile else 640),is_mobile=mobile,has_touch=mobile)
  p.on('pageerror',lambda e:print(e));p.on('console',lambda m:print(m.text[:120]) if m.type=='error' else None)
  def route(r):
   a=r.fetch();r.fulfill(response=a,body=a.text().replace('renderer.render(scene,camera);','window.snap=(x,y,z,u,v,w)=>{camera.fov=68;camera.updateProjectionMatrix();camera.position.set(x,y,z);camera.lookAt(u,v,w);renderer.render(scene,camera);return renderer.domElement.toDataURL("image/jpeg",.94)};renderer.render(scene,camera);'))
  if not mobile:p.route('**/renderer.js*',route)
  p.goto('http://127.0.0.1:8111/explore?peopleAt=1.17')
  assert not p.evaluate("performance.getEntriesByType('resource').some(x=>x.name.includes('.glb'))")
  p.locator('#enter').click();p.wait_for_function('!!document.fullscreenElement');p.wait_for_selector('#inspect-walker',timeout=40000);p.wait_for_timeout(1200)
  p.locator('#inspect-walker').click();p.wait_for_timeout(600)
  p.screenshot(path=out+('/mobile.png' if mobile else '/desktop.png'))
  if not mobile:
   import base64
   for name,args in dict(front=[-3.05,1.16,-5.34,-3.05,.95,-6.95],side=[-1.48,1.16,-6.95,-3.05,.95,-6.95],back=[-3.05,1.16,-8.56,-3.05,.95,-6.95],head=[-2.8,1.57,-6.33,-3.05,1.55,-6.95],car=[-1.95,1.06,-3,1.43,.69,-6.95],shop=[.8,1.85,-7.2,-7.7,2,-7.2]).items():
    open(out+'/'+name+'.jpg','wb').write(base64.b64decode(p.evaluate('a=>snap(...a)',args).split(',')[1]))
  p.locator('#level').click();p.locator('#exit').click();p.wait_for_function('!document.fullscreenElement');p.close();print('ok',mobile)
