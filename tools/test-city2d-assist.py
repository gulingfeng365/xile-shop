"""An on-site player can act through the map. Test accounts never share a login."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('HELP_DIR','/tmp/ginkgo-help'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 errors=[]
 def station(width):
  p=browser.new_page(viewport={'width':width,'height':870},has_touch=True)
  p.set_default_timeout(40000)
  p.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
  p.goto(os.environ['CITY_URL']+'/life')
  p.click('[href="/city2d"]')
  p.wait_for_selector('#game[data-near=home]')
  p.wait_for_selector('#pocket')
  p.click('#mobility')
  for name in ['轨道交通','直达杏林广场']:
   p.locator('#transport').get_by_role('button',name=name,exact=True).first.click()
  p.wait_for_selector('#transport',state='hidden')
  return p
 actor=station(1240);helper=station(390)
 def status(p):return p.request.get(os.environ['CITY_URL']+'/api/world/society').json()
 initial=status(helper)
 actor.click('[data-place^=tram-]')
 actor.wait_for_function("game.dataset.route==='idle' && game.dataset.near.startsWith('tram-')")
 actor.click('#quick')
 for title in ['上车出发','争抢驾驶权']:
  actor.locator('#transport').get_by_role('button',name=title,exact=True).first.click()
 actor.wait_for_selector('#incident[data-stage=warning]')
 assert not helper.is_visible('#assist')
 actor.get_by_role('button',name='仍要争抢驾驶权').click()
 actor.wait_for_selector('#incident[data-stage=driving]')
 helper.wait_for_selector('#assist')
 helper.screenshot(path=out/'help.png')
 for key in ['team','aid']:
  btn=helper.locator('#assist [data-help='+key+']')
  btn.tap()
  btn.wait_for(state='hidden')
  assert status(actor)['life']['report'][key]==1
  print('At the scene',key,flush=True)
 after=status(helper)
 assert initial['account']==after['account']
 assert initial['me']['energy']-after['me']['energy']==10
 assert helper.is_hidden('#assist')
 actor.wait_for_function("document.querySelector('#incidentBody').textContent.includes('急救支援') && document.querySelector('#incidentBody').textContent.includes('乘客已得到协助')")
 actor.screenshot(path=out/'helped.png')
 actor.click('#quick')
 actor.wait_for_selector('#incident[data-stage=escort]')
 assert not errors,errors
 browser.close()
