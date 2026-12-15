"""Real account on a disposable world, no forced outcome."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':1230,'height':850})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(os.environ['CITY_URL']+'/life');p.click('[href="/city2d"]')
 p.wait_for_selector('#game[data-near=home]')
 p.wait_for_function("document.querySelector('#society output').textContent.includes('50 倍')")
 p.keyboard.press('c');p.keyboard.press('c')
 p.wait_for_selector('#game[data-yaw="2"]')
 rect=p.locator('#game').bounding_box()
 scale=max(rect['width']/840,rect['height']/560,.93)
 def meet():
  p.mouse.click(rect['x']+rect['width']/2+41.72*scale,rect['y']+rect['height']/2+10*scale)
  p.get_by_role('button',name='街头互动').click(timeout=10000)
 meet()
 p.locator('#contest button').filter(has_text='争抢物品').click()
 p.get_by_role('button',name='退让').click()
 meet()
 p.locator('#contest button').filter(has_text='折返跑').click()
 p.wait_for_timeout(1000)
 p.screenshot(path='/tmp/ginkgo-race.png')
 p.locator('#contest p').filter(has_text='你的表现').wait_for(timeout=10000)
 print(p.inner_text('#contest p'))
 p.locator('#contest').get_by_role('button',name='离开').click()
 v=p.evaluate("fetch('/api/world/society').then(r=>r.json())")
 q=v['me']['contests'][0]
 assert q['kind']=='race' and q['npc']==32 and v['me']['energy']==q['left']['energy']-6
 assert not v['me'].get('disputed') and not errors,errors
 b.close()
