"""Two isolated local players watch the same street incident."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
out=Path(os.getenv('WITNESS_DIR','/tmp/ginkgo-witness'));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 errors=[]
 def player():
  p=b.new_page(viewport={'width':1230,'height':850})
  p.set_default_timeout(21000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(os.environ['CITY_URL']+'/life');p.click('[href="/city2d"]')
  p.wait_for_selector('#game[data-near=home]')
  p.wait_for_function("document.querySelector('#society output').textContent.includes('50 倍')")
  return p
 guest=player();p=player()
 p.wait_for_selector('#game[data-nearby="1"]')
 p.keyboard.press('c');p.keyboard.press('c')
 p.wait_for_selector('#game[data-yaw="2"]')
 rect=p.locator('#game').bounding_box()
 scale=max(rect['width']/840,rect['height']/560,.93)
 def attempt():
  p.mouse.click(rect['x']+rect['width']/2+41.72*scale,rect['y']+rect['height']/2+10*scale)
  p.get_by_role('button',name='街头互动').click(timeout=10000)
  p.locator('#contest button').filter(has_text='争抢物品').click()
 attempt()
 p.get_by_role('button',name='退让').click()
 p.wait_for_timeout(500)
 assert all(q.get_attribute('#game','data-witnesses')=='0' for q in [p,guest])
 attempt()
 p.get_by_role('button',name='仍要继续').click()
 for q,label in [(p,'player'),(guest,'neighbor')]:
  q.wait_for_function("game.dataset.reaction.includes('call') && game.dataset.speech.includes('抢')",timeout=6500)
  print(label,q.get_attribute('#game','data-witnesses'),q.get_attribute('#game','data-reaction'),q.get_attribute('#game','data-speech'),flush=True)
  q.screenshot(path=out/(label+'.png'))
 p.locator('#contest p').filter(has_text='你的表现').wait_for()
 button=p.locator('#contest button').filter(has_text='归还')
 if button.count():button.first.click()
 p.locator('#contest').get_by_role('button',name='离开').click()
 for q in [p,guest]:q.wait_for_selector('#game[data-witnesses="0"]')
 assert not errors,errors
 b.close()
